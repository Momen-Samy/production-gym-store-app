import {
  ADMIN_GOVERNORATES_PAGE_SIZE,
  type AdminGovernorate,
  type AdminGovernorateBody,
  type AdminGovernorateCreateBody,
  type AdminGovernorateList,
  adminGovernoratesQuery,
  ERROR_CODES,
} from "@ox/backend/contracts";
import { data } from "react-router";
import { api } from "./api.server";
import { ApiError } from "./api-error.server";
import { type BackendCity, egpToPiasters, piastersToEgp } from "./backend-types.server";
import { paginate } from "./paginate";
import { parseQuery } from "./request.server";
import { requireAdmin } from "./session.server";

function mapGovernorate(c: BackendCity): AdminGovernorate {
  return {
    id: c.cityId,
    name: c.cityName,
    shippingFee: egpToPiasters(c.shippingPrice),
    isActive: c.isActive,
  };
}

export async function getAdminGovernorates(request: Request): Promise<AdminGovernorateList> {
  await requireAdmin(request);
  const query = parseQuery(request, adminGovernoratesQuery);
  const { cities } = await api<{ cities: BackendCity[] }>(request, "/api/cities");
  const needle = query.q?.toLowerCase();
  const matches = cities
    .map(mapGovernorate)
    .filter((g) => !needle || g.name.toLowerCase().includes(needle));
  const { items, ...paging } = paginate(matches, query.page, ADMIN_GOVERNORATES_PAGE_SIZE);
  return { governorates: items, ...paging };
}

export async function createAdminGovernorate(
  request: Request,
  body: AdminGovernorateCreateBody,
): Promise<AdminGovernorate> {
  await requireAdmin(request);
  try {
    const { city } = await api<{ city: BackendCity }>(request, "/api/cities", {
      method: "POST",
      body: JSON.stringify({
        cityName: body.name,
        shippingPrice: piastersToEgp(body.shippingFee),
        isActive: body.isActive,
      }),
    });
    return mapGovernorate(city);
  } catch (err) {
    if (
      err instanceof ApiError &&
      (err.code === ERROR_CODES.CITY_ALREADY_EXISTS || err.code === ERROR_CODES.VALIDATION_ERROR)
    ) {
      throw err;
    }
    throw new ApiError(500, ERROR_CODES.SAVE_FAILED, "Couldn't create city");
  }
}

export async function updateAdminGovernorate(
  request: Request,
  id: string,
  body: AdminGovernorateBody,
): Promise<AdminGovernorate> {
  await requireAdmin(request);
  try {
    const { city } = await api<{ city: BackendCity }>(request, `/api/cities/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        shippingPrice: piastersToEgp(body.shippingFee),
        isActive: body.isActive,
      }),
    });
    return mapGovernorate(city);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      throw data(null, { status: 404 });
    }
    throw new ApiError(500, ERROR_CODES.SAVE_FAILED, "Couldn't save");
  }
}
