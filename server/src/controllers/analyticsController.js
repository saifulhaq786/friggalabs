import * as analyticsService from '../services/analyticsService.js';

export async function getAnalyticsSummary(_req, res) {
  const summary = await analyticsService.getAnalyticsSummary();
  res.status(200).json({ success: true, data: summary });
}
