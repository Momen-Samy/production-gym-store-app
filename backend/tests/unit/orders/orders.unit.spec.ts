const mockService = {
  getOrders: jest.fn(),
  getUserOrderStats: jest.fn(),
  getOrderById: jest.fn(),
  createOrder: jest.fn(),
  updateOrder: jest.fn(),
  cancelOrder: jest.fn(),
  updateOrderStatus: jest.fn(),
  updateOrderPayment: jest.fn(),
};

jest.mock("../../../src/modules/orders/orders.service", () => ({
  ordersService: mockService,
}));

jest.mock("../../../src/common/cache/cache-version", () => ({
  getCacheVersion: jest.fn().mockResolvedValue(1),
  bumpCacheVersion: jest.fn().mockResolvedValue(2),
}));

import type { NextFunction, Request, Response } from "express";
import { UnauthorizedError } from "../../../src/common/errors/app-error";
import {
  cancelOrder,
  createOrder,
  getOrderById,
  getOrders,
  getUserOrderStats,
  updateOrder,
  updateOrderPayment,
  updateOrderStatus,
} from "../../../src/modules/orders/orders.controller";

function makeRes(
  user?: { id: string; role: "user" | "admin"; isAnonymous?: boolean },
): Response {
  return {
    locals: user ? { session: { user } } : {},
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    end: jest.fn().mockReturnThis(),
  } as unknown as Response;
}

describe("OrdersController (unit)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("lists orders and returns 200 envelope", async () => {
    const user = { id: "anon-1", role: "user" as const, isAnonymous: true };
    const req = { query: { status: "pending" } } as unknown as Request;
    const res = makeRes(user);
    const next = jest.fn() as unknown as NextFunction;
    const items = [{ orderId: 1 }];
    mockService.getOrders.mockResolvedValue(items);

    getOrders(req, res, next);
    await new Promise(process.nextTick);

    expect(mockService.getOrders).toHaveBeenCalledWith(user, {
      status: "pending",
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { orders: items },
    });
  });

  it("gets order by id, creates order, and cancels order", async () => {
    const user = { id: "user-1", role: "user" as const, isAnonymous: false };
    const res = makeRes(user);
    const next = jest.fn() as unknown as NextFunction;
    const orderId = "po-1000";
    const addressId = "22222222-2222-4222-8222-222222222222";
    const paymentId = "33333333-3333-4333-8333-333333333333";
    const order = { orderId };
    mockService.getOrderById.mockResolvedValue(order);
    mockService.createOrder.mockResolvedValue({ orderId });
    mockService.cancelOrder.mockResolvedValue({ ...order, status: "canceled" });

    getOrderById({ params: { id: orderId } } as unknown as Request, res, next);
    await new Promise(process.nextTick);
    expect(mockService.getOrderById).toHaveBeenCalledWith(orderId, user);
    expect(res.status).toHaveBeenCalledWith(200);

    createOrder(
      { body: { addressId, method: "cash" } } as Request,
      res,
      next,
    );
    await new Promise(process.nextTick);
    expect(mockService.createOrder).toHaveBeenCalledWith(user, {
      addressId,
      method: "cash",
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { orderId },
    });

    mockService.updateOrder.mockResolvedValue({ ...order, method: "card" });
    updateOrder(
      {
        params: { id: orderId },
        body: { method: "card" },
      } as unknown as Request,
      res,
      next,
    );
    await new Promise(process.nextTick);
    expect(mockService.updateOrder).toHaveBeenCalledWith(orderId, user, {
      method: "card",
    });
    expect(res.status).toHaveBeenCalledWith(200);

    cancelOrder({ params: { id: orderId } } as unknown as Request, res, next);
    await new Promise(process.nextTick);
    expect(mockService.cancelOrder).toHaveBeenCalledWith(orderId, user);
    expect(res.status).toHaveBeenCalledWith(200);

    const admin = { id: "admin-1", role: "admin" as const };
    const adminRes = makeRes(admin);
    const updatedOrder = { orderId, status: "delivered" };
    const updatedPayment = { paymentId, status: "paid" };
    mockService.updateOrderStatus.mockResolvedValue(updatedOrder);
    mockService.updateOrderPayment.mockResolvedValue(updatedPayment);

    updateOrderStatus(
      {
        params: { id: orderId },
        body: { status: "delivered" },
      } as unknown as Request,
      adminRes,
      next,
    );
    await new Promise((resolve) => setImmediate(resolve));
    expect(mockService.updateOrderStatus).toHaveBeenCalledWith(
      orderId,
      {
        status: "delivered",
      },
      admin,
    );
    expect(adminRes.json).toHaveBeenCalledWith({
      success: true,
      data: { order: updatedOrder },
    });

    updateOrderPayment(
      {
        params: { id: orderId, paymentId },
        body: { status: "paid" },
      } as unknown as Request,
      adminRes,
      next,
    );
    await new Promise(process.nextTick);
    expect(mockService.updateOrderPayment).toHaveBeenCalledWith(
      orderId,
      paymentId,
      { status: "paid" },
    );
    expect(adminRes.json).toHaveBeenCalledWith({
      success: true,
      data: { payment: updatedPayment },
    });
  });

  it("updates order status and payment as admin", async () => {
    const admin = { id: "admin-1", role: "admin" as const };
    const res = makeRes(admin);
    const next = jest.fn() as unknown as NextFunction;
    const orderId = "po-1000";
    const paymentId = "33333333-3333-4333-8333-333333333333";
    const updatedOrder = { orderId, status: "delivered" };
    const updatedPayment = { paymentId, status: "paid" };
    mockService.updateOrderStatus.mockResolvedValue(updatedOrder);
    mockService.updateOrderPayment.mockResolvedValue(updatedPayment);

    updateOrderStatus(
      {
        params: { id: orderId },
        body: { status: "delivered" },
      } as unknown as Request,
      res,
      next,
    );
    await new Promise((resolve) => setImmediate(resolve));
    expect(mockService.updateOrderStatus).toHaveBeenCalledWith(
      orderId,
      {
        status: "delivered",
      },
      admin,
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { order: updatedOrder },
    });

    updateOrderPayment(
      {
        params: { id: orderId, paymentId },
        body: { status: "paid" },
      } as unknown as Request,
      res,
      next,
    );
    await new Promise(process.nextTick);
    expect(mockService.updateOrderPayment).toHaveBeenCalledWith(
      orderId,
      paymentId,
      { status: "paid" },
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { payment: updatedPayment },
    });
  });

  it("forwards UnauthorizedError when session is missing", async () => {
    const next = jest.fn() as unknown as NextFunction;

    getOrders({ query: {} } as Request, makeRes(), next);
    await new Promise(process.nextTick);

    expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(
      UnauthorizedError,
    );
    expect(mockService.getOrders).not.toHaveBeenCalled();
  });

  it("returns per-user order stats in 200 envelope", async () => {
    const admin = { id: "admin-1", role: "admin" as const };
    const req = {
      query: { userIds: ["11111111-1111-4111-8111-111111111111"] },
    } as unknown as Request;
    const res = makeRes(admin);
    const next = jest.fn() as unknown as NextFunction;
    const stats = [
      {
        userId: "11111111-1111-4111-8111-111111111111",
        total: 4,
        delivered: 2,
        returned: 1,
        canceled: 1,
      },
    ];
    mockService.getUserOrderStats.mockResolvedValue(stats);

    getUserOrderStats(req, res, next);
    await new Promise(process.nextTick);

    expect(mockService.getUserOrderStats).toHaveBeenCalledWith(req.query);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { stats },
    });
  });
});
