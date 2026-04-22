import consumedRepository from '../repositories/consumedRepository.js';

const VALID_WORK_TYPES = ['movie', 'tv', 'anime', 'book'];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function reshapeRow(row) {
  const { year, month } = row._id;
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const label = `${MONTH_NAMES[month - 1]} ${year}`;
  const counts = { movie: 0, tv: 0, anime: 0, book: 0 };
  for (const bucket of row.buckets) {
    if (VALID_WORK_TYPES.includes(bucket.workType)) {
      counts[bucket.workType] = bucket.count;
    }
  }
  return { month: monthKey, label, counts };
}

export async function getMonthlyStats(req, res, next) {
  try {
    const rows = await consumedRepository.monthlyCounts(req.user._id);
    const months = rows.map(reshapeRow);
    res.json({ months });
  } catch (err) {
    next(err);
  }
}
