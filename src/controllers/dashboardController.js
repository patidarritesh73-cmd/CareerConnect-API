import { getDashboardStats } from "../services/dashboardService.js";

export async function getDashboard(req, res, next) {
  try {
    const stats = await getDashboardStats(req.user);
    return res.status(200).json({ success: true, data: stats });
  } catch (error) {
    next(error);
  }
}
