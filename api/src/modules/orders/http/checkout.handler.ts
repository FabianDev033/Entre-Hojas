import { asyncHandler } from "../../../utils/async-handler.js";
import { container } from "../../../main/container.js";
import { parseCheckoutRequest } from "./checkout.request.js";

/** POST /api/ordenes/checkout */
export const checkout = asyncHandler(async (request, response) => {
  const result = await container.placeOrder.execute(parseCheckoutRequest(request.body));
  response.status(201).json(result);
});
