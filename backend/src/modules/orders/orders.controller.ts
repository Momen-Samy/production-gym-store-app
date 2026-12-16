import type { Request, Response } from "express";
import { bumpCacheVersion } from "../../common/cache/cache-version";
import { UnauthorizedError } from "../../common/errors/app-error";
import { asyncHandler } from "../../common/middlewares/async-handler";
import type { SessionUser } from "../../common/types/express";
import { sendSuccess } from "../../common/utils/response-envelope";
import type {
  OrderCreateDto,
  OrderListQueryDto,
  OrderPaymentUpdateDto,
  OrderStatusUpdateDto,
  OrderUpdateDto,
  UserOrderStatsQueryDto,
} from "./orders.dto";
import { ordersService } from "./orders.service";

function requireSessionUser(res: Response): SessionUser {
  const user = res.locals.session?.user;
  if (!user) {
    throw new UnauthorizedError();
  }
  return user;
}

export const getOrders = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const user = requireSessionUser(res);
    const orders = await ordersService.getOrders(
      user,
      req.query as OrderListQueryDto,
    );
    sendSuccess(res, 200, { orders });
  },
);

export const getUserOrderStats = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const stats = await ordersService.getUserOrderStats(
      req.query as UserOrderStatsQueryDto,
    );
    sendSuccess(res, 200, { stats });
  },
);

export const getOrderById = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const user = requireSessionUser(res);
    const order = await ordersService.getOrderById(
      req.params.id as string,
      user,
    );
    sendSuccess(res, 200, { order });
  },
);

export const getOrderByAccessToken = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const order = await ordersService.getOrderByAccessToken(
      req.params.token as string,
    );
    res.set("Cache-Control", "private, no-store");
    sendSuccess(res, 200, { order });
  },
);

export const createOrder = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const user = requireSessionUser(res);
    const created = await ordersService.createOrder(
      user,
      req.body as OrderCreateDto,
    );
    sendSuccess(res, 201, created);
  },
);

export const updateOrder = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const user = requireSessionUser(res);
    const order = await ordersService.updateOrder(
      req.params.id as string,
      user,
      req.body as OrderUpdateDto,
    );
    sendSuccess(res, 200, { order });
  },
);

export const cancelOrder = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const user = requireSessionUser(res);
    const order = await ordersService.cancelOrder(
      req.params.id as string,
      user,
    );
    sendSuccess(res, 200, { order });
  },
);

export const updateOrderStatus = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const user = requireSessionUser(res);
    const body = req.body as OrderStatusUpdateDto;
    const order = await ordersService.updateOrderStatus(
      req.params.id as string,
      body,
      user,
    );
    if (body.status === "delivered" || body.status === "returned") {
      await bumpCacheVersion();
    }
    sendSuccess(res, 200, { order });
  },
);

export const updateOrderPayment = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const payment = await ordersService.updateOrderPayment(
      req.params.id as string,
      req.params.paymentId as string,
      req.body as OrderPaymentUpdateDto,
    );
    sendSuccess(res, 200, { payment });
  },
);
