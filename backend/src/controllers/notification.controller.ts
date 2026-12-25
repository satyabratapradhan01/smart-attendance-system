import type { RequestHandler } from "express";
import { getPrisma } from "../lib/prisma.js";

export const listNotifications: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user!;
    const prisma = getPrisma();

    const notifications = await prisma.notification.findMany({
      where: { userId: user.id, branchId: user.branchId },
      orderBy: { createdAt: "desc" },
      take: 25,
    });

    res.status(200).json({
      success: true,
      notifications: notifications.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        type: n.type,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const markNotificationRead: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user!;
    const prisma = getPrisma();
    const notificationId = String(req.params.id);

    await prisma.notification.updateMany({
      where: {
        id: notificationId,
        userId: user.id,
        branchId: user.branchId,
      },
      data: { isRead: true },
    });

    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
};

export const markAllNotificationsRead: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const user = req.user!;
    const prisma = getPrisma();

    await prisma.notification.updateMany({
      where: { userId: user.id, branchId: user.branchId, isRead: false },
      data: { isRead: true },
    });

    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
};
