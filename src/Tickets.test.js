import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import TicketsScreen from "./screens/Tickets";

jest.mock("./firebase/config", () => ({
  auth: { currentUser: null },
  db: {},
}));

jest.mock("firebase/auth", () => ({
  onAuthStateChanged: (auth, callback) => {
    callback(null);
    return jest.fn();
  },
}));

jest.mock("firebase/database", () => ({
  ref: jest.fn(),
  push: jest.fn(),
  onValue: (reference, callback) => {
    callback({ val: () => null });
    return jest.fn();
  },
}));

describe("Sahayak Ticket Booking Module", () => {
  test("renders ticket booking screen", () => {
    render(<TicketsScreen />);

    expect(screen.getByText("Book Ticket")).toBeInTheDocument();
    expect(screen.getByText(/My Tickets/)).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /Search Buses/ }),
    ).toBeInTheDocument();
  });

  test("displays validation when searching without details", () => {
    window.alert = jest.fn();

    render(<TicketsScreen />);

    const searchButton = screen.getByRole("button", { name: /Search Buses/ });

    fireEvent.click(searchButton);

    expect(window.alert).toHaveBeenCalledWith("Please fill all fields");
  });

  test("does not allow selecting the source city as destination", () => {
    render(<TicketsScreen />);

    const cityButtons = screen.getAllByRole("button", { name: /Select city/ });
    fireEvent.click(cityButtons[0]);

    const availableCities = screen.getAllByRole("button", { name: /🏙️/ });
    const selectedCity = availableCities[0];
    const cityName = selectedCity.textContent.trim();

    fireEvent.click(selectedCity);

    const destinationButton = screen.getByRole("button", {
      name: /Select city/,
    });
    fireEvent.click(destinationButton);

    expect(
      screen.queryByRole("button", { name: cityName }),
    ).not.toBeInTheDocument();
  });

  test("displays available buses after selecting a valid journey", () => {
    render(<TicketsScreen />);

    fireEvent.click(screen.getAllByRole("button", { name: /Select city/ })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: /🏙️/ })[0]);

    fireEvent.click(screen.getByRole("button", { name: /Select city/ }));
    fireEvent.click(screen.getAllByRole("button", { name: /🏙️/ })[0]);

    fireEvent.click(screen.getByRole("button", { name: /dd-mm-yyyy/ }));

    const calendarDate = screen
      .getAllByRole("button")
      .find(
        (button) => /^\d+$/.test(button.textContent.trim()) && !button.disabled,
      );
    expect(calendarDate).toBeDefined();
    fireEvent.click(calendarDate);

    fireEvent.click(screen.getByRole("button", { name: /Search Buses/ }));

    expect(screen.getAllByText("AC Deluxe").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/seats left/).length).toBeGreaterThan(0);
  });
});
