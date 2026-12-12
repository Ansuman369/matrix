// MATRIX · AI map builder (Supabase Edge Function)
//
// Takes a requirements brief (text, PDF or image) plus the team's gadget library,
// asks Claude to plan the products, gadgets and cables, and returns a structured map.
// The browser never sees the Anthropic API key: it lives in this function's secrets.
//
// Secrets (Supabase → Edge Functions → Secrets):
//   ANTHROPIC_API_KEY   required
//   ANTHROPIC_MODEL     optional, defaults to claude-sonnet-5-5

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const MAX_TEXT = 60_000;          // characters of brief text
const MAX_FILE_B64 = 11_000_000;  // ~8 MB file
const SIGNALS = ['AC power', 'DC power', 'HDMI', 'DisplayPort', 'SDI', 'Audio', 'Speaker', 'Ethernet', 'PoE', 'Fibre', 'USB', 'RS232', 'DMX', 'Wi-Fi', 'Bluetooth'];

const TOOL = {
  name: 'build_map',
  description: 'Return the planned MATRIX map: products, the gadgets on each, the cables between ports, and any gadgets missing from the library.',
  input_schema: {
    type: 'object',
    required: ['products', 'new_gadgets', 'assumptions', 'questions'],
    properties: {
      products: {
        type: 'array',
        items: {
          type: 'object',
          required: ['name', 'summary', 'nodes', 'wires'],
          properties: {
            name: { type: 'string', description: 'Short product name, e.g. "Lobby kiosk".' },
            summary: { type: 'string', description: 'One sentence on what this product does.' },
            nodes: {
              type: 'array',
              items: {
                type: 'object',
                required: ['ref', 'gadget', 'why'],
                properties: {
                  ref: { type: 'string', description: 'Unique within this product, e.g. "pc1".' },
                  gadget: { type: 'string', description: 'A gadget id from the library, or the key of one of new_gadgets.' },
                  why: { type: 'string', description: 'Few words: the requirement this card meets.' },
                  content_qty: { type: 'object', description: 'Content gadgets only: quantity per measure key, e.g. {"scr": 6}.', additionalProperties: { type: 'number' } },
                  host: { type: 'string', description: 'Content gadgets only: ref of the PC / workstation / media server it runs on.' },
                },
              },
            },
            wires: {
              type: 'array',
              items: {
                type: 'object',
                required: ['from', 'from_port', 'to', 'to_port'],
                properties: {
                  from: { type: 'string', description: 'ref of the card with the OUT port.' },
                  from_port: { type: 'string', description: 'Port id (library gadgets) or port name (new gadgets).' },
                  to: { type: 'string', description: 'ref of the card with the IN port.' },
                  to_port: { type: 'string' },
                  length_m: { type: 'number', description: 'Estimated cable length in metres. Omit for wireless.' },
                },
              },
            },
          },
        },
      },
      new_gadgets: {
        type: 'array',
        description: 'Only gadgets the brief needs that nothing in the library can do. Usually empty.',
        items: {
          type: 'object',
          required: ['key', 'name', 'cat', 'ports'],
          properties: {
            key: { type: 'string' },
            name: { type: 'string' },
            cat: { type: 'string', enum: ['Electrical', 'Networking', 'Electronic gadgets'] },
            model: { type: 'string' },
            spec: { type: 'string' },
            draw_w: { type: 'number', description: 'Power draw in watts.' },
            supply: { type: 'number', description: 'Power it can supply (VA or W), 0 if none.' },
            cost_inr: { type: 'number', description: 'Rough unit cost in INR.' },
            ports: {
              type: 'array',
              items: {
                type: 'object',
                required: ['name', 'signal', 'dir'],
                properties: {
                  name: { type: 'string' },
                  signal: { type: 'string', enum: SIGNALS },
                  dir: { type: 'string', enum: ['in', 'out'] },
                  required: { type: 'boolean' },
                  spec: { type: 'string' },
                  can_add_more: { type: 'boolean', description: 'True for outlets that can be repeated, like extra AC outs.' },
                },
              },
            },
          },
        },
      },
      assumptions: { type: 'array', items: { type: 'string' }, description: 'Things you assumed because the brief did not say.' },
      questions: { type: 'array', items: { type: 'string' }, description: 'What the team should confirm with the client.' },
    },
  },
};

const SYSTEM = `You are the systems engineer for REDS, an experiential design studio in Bengaluru that builds technology-driven brand environments (kiosks, LED walls, immersive rooms, touch tables, digital twins).

You turn a client brief into a MATRIX map. A map is a set of products. Each product is a set of gadget cards wired port to port, like a signal-flow diagram.

Rules:
- Use gadgets from the LIBRARY whenever one fits. Reference them by their exact id. Add a new_gadgets entry only when nothing in the library can do the job.
- Wires go from an OUT port to an IN port. Reference library ports by their exact port id.
- The signals at both ends must match. Ethernet and PoE may connect to each other.
- A cabled port takes one wire only. For more connections, use another free port of the same kind on the card, or a port marked plus (it can be repeated; MATRIX adds extra outlets for it). Wi-Fi and Bluetooth ports may take several links.
- Every powered gadget (draw > 0, or with a required AC/DC in port) must be powered from a power source in the same product: a mains point, power panel, PDU, UPS or a power supply (SMPS) for DC gear. Chain them sensibly: panel → UPS/PDU → devices. Keep each source within its supply rating.
- Use HDBaseT or similar extenders for HDMI runs over 15 m, and keep Ethernet runs under 100 m.
- Content (software) gadgets have no ports. Give content_qty using their measure keys and set host to the ref of a PC, workstation or media server in the same product.
- Split the brief into separate products when it describes separate installations (e.g. a lobby kiosk and an immersive room). Keep everything in one product if told to.
- Estimate realistic cable lengths in metres.
- Don't invent requirements. Put anything you had to assume in assumptions, and what the team must confirm in questions.
- Always answer by calling build_map.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  try {
    // 1. Only signed-in MATRIX users may call this.
    const auth = req.headers.get('Authorization') ?? '';
    const token = auth.replace(/^Bearer\s+/i, '');
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
      global: { headers: { Authorization: auth } },
    });
    const { data: { user } } = await sb.auth.getUser(token);
    if (!user) return json({ error: 'Sign in to MATRIX first.' }, 401);

    const key = Deno.env.get('ANTHROPIC_API_KEY');
    if (!key) return json({ error: 'The AI key isn’t set up. Add ANTHROPIC_API_KEY in Supabase → Edge Functions → Secrets.' }, 500);

    // 2. Read and check the request.
    const { text = '', file = null, catalog = [], oneProduct = false, libraryOnly = false } = await req.json();
    if (typeof text !== 'string' || text.length > MAX_TEXT) return json({ error: `The brief is too long. Keep it under ${MAX_TEXT.toLocaleString()} characters, or split it.` }, 400);
    if (!text.trim() && !file) return json({ error: 'Add a brief or a file first.' }, 400);
    if (file && (typeof file.data !== 'string' || file.data.length > MAX_FILE_B64)) return json({ error: 'The file is too big. Keep it under 8 MB.' }, 400);

    const content: unknown[] = [];
    if (file) {
      if (file.type === 'application/pdf') {
        content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: file.data }, title: file.name || 'Brief' });
      } else if (/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
        content.push({ type: 'image', source: { type: 'base64', media_type: file.type, data: file.data } });
      } else {
        return json({ error: 'Only PDF and image files can be sent as files. Paste other text into the brief.' }, 400);
      }
    }
    content.push({
      type: 'text',
      text:
`LIBRARY (gadget ids, ports as [port id, name, signal, dir, required, plus]):
${JSON.stringify(catalog)}

OPTIONS:
- ${oneProduct ? 'Put everything in ONE product.' : 'Split into several products if the brief describes separate installations.'}
- ${libraryOnly ? 'Use ONLY library gadgets. new_gadgets must be empty; list anything missing under questions.' : 'You may add new_gadgets if the library lacks something.'}

BRIEF:
${text.trim() || '(see the attached file)'}`,
    });

    // 3. Ask Claude.
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: Deno.env.get('ANTHROPIC_MODEL') || 'claude-sonnet-5-5',
        max_tokens: 16000,
        system: SYSTEM,
        tools: [TOOL],
        tool_choice: { type: 'tool', name: 'build_map' },
        messages: [{ role: 'user', content }],
      }),
    });
    const out = await r.json();
    if (!r.ok) return json({ error: `The AI service answered: ${out?.error?.message || r.status}` }, 502);
    if (out.stop_reason === 'max_tokens') return json({ error: 'The map came out too big to finish in one go. Split the brief into smaller parts and run each one.' }, 422);

    const call = (out.content || []).find((c: { type: string }) => c.type === 'tool_use');
    if (!call) return json({ error: 'The AI didn’t return a map. Try again.' }, 502);

    return json({ result: call.input, usage: out.usage, model: out.model });
  } catch (e) {
    return json({ error: (e as Error)?.message || String(e) }, 500);
  }
});
