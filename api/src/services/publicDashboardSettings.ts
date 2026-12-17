import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";

export async function getPublicDashboardSetting() {
  const setting = await prisma.publicDashboardSetting.findUnique({
    where: { id: 1 },
    select: { percentage: true },
  });
  if (!setting) {
    throw new AppError(503, "PUBLIC_DASHBOARD_SETTING_UNAVAILABLE", "Public dashboard settings are unavailable");
  }
  return setting;
}

export async function updatePublicDashboardSetting(percentage: number) {
  return prisma.publicDashboardSetting.update({
    where: { id: 1 },
    data: { percentage },
    select: { percentage: true },
  });
}
