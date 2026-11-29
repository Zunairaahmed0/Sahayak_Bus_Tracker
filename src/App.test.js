import React from "react";
import { render, screen } from "@testing-library/react";
import App from "./App";

// Mock map components
jest.mock("./screens/LiveMap", () => () => <div>Mock Live Map</div>);

jest.mock("./components/HomeMiniMap", () => () => (
  <div>Mock Home Mini Map</div>
));

// Mock Login component
jest.mock("./screens/Login", () => () => <div>Sahayak Login Screen</div>);

// Mock Firebase
jest.mock("firebase/auth", () => ({
  onAuthStateChanged: (auth, callback) => {
    callback(null);
    return jest.fn();
  },
}));

jest.mock("./firebase/config", () => ({
  auth: {},
  db: {},
}));

// Test 1: Application renders login screen
test("renders Sahayak login screen", () => {
  render(<App />);

  expect(screen.getByText("Sahayak Login Screen")).toBeInTheDocument();
});
