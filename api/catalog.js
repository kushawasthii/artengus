import { catalogNames, fetchCatalogRow } from '../src/services/api.js';

// Only serve predefined public rows. No user keys or arbitrary upstream URLs.
export default async function catalog(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  const rows = {};
  await Promise.allSettled(catalogNames.map(async name => {
    rows[name] = await fetchCatalogRow(name);
  }));
  const count = Object.keys(rows).length;
  if (!count) return res.status(503).json({});
  if (count === catalogNames.length) {
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  }
  return res.status(200).json(rows);
}
