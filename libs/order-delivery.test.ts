import { describe, expect, it } from "vitest";
import { toOrderDelivery } from "./delivery-status";

describe("toOrderDelivery", () => {
  it("is null when the package has no rider delivery", () => {
    expect(toOrderDelivery(undefined)).toBeNull();
    expect(toOrderDelivery(null)).toBeNull();
  });

  it("maps the shopper's delivery block and trims empty text to null", () => {
    expect(
      toOrderDelivery({
        status: "en_route_to_customer",
        step_label: "On the way",
        rider_first_name: " Kwame ",
        vehicle_type: "motorbike",
        rider_phone: "0245556677",
        dropoff_code: "4719",
        eta_minutes: 9,
      }),
    ).toEqual({
      status: "en_route_to_customer",
      stepLabel: "On the way",
      riderFirstName: "Kwame",
      vehicleType: "motorbike",
      riderPhone: "0245556677",
      dropoffCode: "4719",
      etaMinutes: 9,
    });
  });

  it("leaves out what the API withheld", () => {
    expect(toOrderDelivery({ status: "accepted", rider_phone: "", dropoff_code: null })).toEqual({
      status: "accepted",
      stepLabel: null,
      riderFirstName: null,
      vehicleType: null,
      riderPhone: null,
      dropoffCode: null,
      etaMinutes: null,
    });
  });
});
