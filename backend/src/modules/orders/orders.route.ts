import { Router } from "express";
import {
  requireAuth,
  requireSession,
} from "../../common/middlewares/require-auth";
import { requireRole } from "../../common/middlewares/require-role";
import { validateRequest } from "../../common/middlewares/validate-request";
import {
  cancelOrder,
  createOrder,
  getOrderByAccessToken,
  getOrderById,
  getOrders,
  getUserOrderStats,
  updateOrder,
  updateOrderPayment,
  updateOrderStatus,
} from "./orders.controller";
import {
  accessTokenParamSchema,
  idParamSchema,
  orderCreateSchema,
  orderListQuerySchema,
  orderPaymentParamsSchema,
  orderPaymentUpdateSchema,
  orderStatusUpdateSchema,
  orderUpdateSchema,
  userOrderStatsQuerySchema,
} from "./orders.dto";

export const ordersRouter = Router();

ordersRouter.get(
  "/",
  requireAuth,
  requireRole("user", "admin"),
  validateRequest({ query: orderListQuerySchema }),
  getOrders,
);

ordersRouter.get(
  "/stats/users",
  requireAuth,
  requireRole("admin"),
  validateRequest({ query: userOrderStatsQuerySchema }),
  getUserOrderStats,
);

ordersRouter.get(
  "/link/:token",
  validateRequest({ params: accessTokenParamSchema }),
  getOrderByAccessToken,
);

ordersRouter.get(
  "/:id",
  requireAuth,
  requireRole("user", "admin"),
  validateRequest({ params: idParamSchema }),
  getOrderById,
);
ordersRouter.post(
  "/",
  requireSession,
  requireRole("user"),
  validateRequest({ body: orderCreateSchema }), // valid request
  createOrder,
);

ordersRouter.put(
  "/:id",
  requireSession,
  requireRole("user"),
  validateRequest({ params: idParamSchema, body: orderUpdateSchema }),
  updateOrder,
);

ordersRouter.post(
  "/:id/cancel",
  requireSession,
  requireRole("user"),
  validateRequest({ params: idParamSchema }),
  cancelOrder,
);

ordersRouter.put(
  "/:id/status",
  requireAuth,
  requireRole("admin"),
  validateRequest({ params: idParamSchema, body: orderStatusUpdateSchema }),
  updateOrderStatus,
);

ordersRouter.put(
  "/:id/payments/:paymentId",
  requireAuth,
  requireRole("admin"),
  validateRequest({
    params: orderPaymentParamsSchema,
    body: orderPaymentUpdateSchema,
  }),
  updateOrderPayment,
);
