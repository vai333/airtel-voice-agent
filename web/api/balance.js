// Returns only the wallet balance in dollars. The Bolna key never leaves the server.
export default async function handler(req, res) {
  try {
    const r = await fetch('https://api.bolna.ai/user/me', { headers: { Authorization: `Bearer ${process.env.BOLNA_API_KEY}` }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    const { wallet } = await r.json(); // cents
    if (typeof wallet !== 'number') throw new Error('no wallet');
    res.setHeader('Cache-Control', 'public, s-maxage=10, stale-while-revalidate=20');
    res.status(200).json({ usd: Math.round(wallet) / 100 });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'unavailable' });
  }
}
