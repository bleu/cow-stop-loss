/**
 * @jest-environment jsdom
 * @jest-environment-options {"customExportConditions": ["node", "node-addons"]}
 */

import { fireEvent, render, screen, within } from "@testing-library/react";
import React from "react";

import LandingPageRoute from "#/app/page";

it("links to the terms from the stop-loss protection answer", () => {
  render(<LandingPageRoute />);
  const question = "Does a stop-loss order guarantee protection?";
  fireEvent.click(screen.getByRole("button", { name: question }));

  const answer = screen.getByRole("region", { name: question });
  expect(within(answer).getByRole("link", { name: "Terms" })).toHaveAttribute(
    "href",
    "/terms",
  );
});

it("shows the landing page and links to the trading app without a wallet", () => {
  render(<LandingPageRoute />);

  expect(
    screen.getByRole("heading", {
      level: 1,
      name: /a safety net for your stock tokens/i,
    }),
  ).toBeVisible();
  const links = screen.getAllByRole("link", { name: "Open app" });
  expect(links).toHaveLength(2);
  for (const link of links) expect(link).toHaveAttribute("href", "/app");
  expect(screen.getByRole("link", { name: /how it works/i })).toHaveAttribute(
    "href",
    "#how-it-works",
  );
  expect(screen.queryByRole("button", { name: /connect wallet/i })).toBeNull();
});

it("presents preparation and control throughout the landing page", () => {
  render(<LandingPageRoute />);

  expect(
    screen.getByText(
      /Set your exit plan on your terms: define stop-loss conditions/,
    ),
  ).toBeVisible();
  expect(screen.getByText("Set your safety net")).toBeVisible();
  expect(
    screen.getByText(
      "Choose your trigger, minimum amount to receive, and expiry. Review everything before you sign.",
    ),
  ).toBeVisible();
  expect(
    screen.getByText("Understand your order and stay in control."),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Make a plan before you need it." }),
  ).toBeVisible();
  expect(
    screen.getByText(
      "Set your conditions now, so you're prepared when the market moves.",
    ),
  ).toBeVisible();
});

it.each([
  {
    question: "What is CoW Air Rescue?",
    opening:
      "CoW Air Rescue helps you prepare for market drops without worrying about watching prices around the clock.",
    warning: "Execution is not guaranteed.",
  },
  {
    question: "Can I cancel an order?",
    opening: "You can request cancellation while your order is still open.",
    warning:
      "The order may still execute before that transaction is confirmed. Completed fills cannot be undone.",
  },
  {
    question: "Is the trigger price my sale price?",
    opening:
      "Your minimum buy amount sets the lowest amount you agree to receive.",
    warning:
      "The displayed market price is an oracle reference, not a firm quote.",
  },
  {
    question: "Can I set a stop-loss for Stock Tokens?",
    opening:
      "Yes. On Robinhood, you can sell supported Stock Tokens and funds into USDG.",
    warning:
      "A stop-loss can still execute after the market closes while both prices are within the order's freshness timeout.",
  },
  {
    question: "Does a stop-loss order guarantee protection?",
    opening:
      "A stop-loss helps you plan your response to a price drop, but it cannot guarantee protection.",
    warning:
      "Oracle faults or delays, sharp price changes, a token depeg, low liquidity, network failures, and smart-contract faults can cause unexpected triggers, failed execution, or losses.",
  },
])(
  "starts '$question' with its benefit or available control",
  ({ question, opening, warning }) => {
    render(<LandingPageRoute />);

    fireEvent.click(screen.getByRole("button", { name: question }));

    const answer = screen.getByRole("region", { name: question });
    expect(answer.textContent?.startsWith(opening)).toBe(true);
    expect(answer).toHaveTextContent(warning);
  },
);

it("keeps one decorative cow beside the hero copy", () => {
  render(<LandingPageRoute />);

  const hero = screen.getByRole("region", {
    name: /a safety net for your stock tokens/i,
  });
  const scene = hero.querySelector(".landing-scene");
  expect(scene).toHaveAttribute("aria-hidden", "true");
  expect(scene?.querySelectorAll(".landing-passenger")).toHaveLength(1);
  expect(scene?.querySelector(".rescue-landing-art")).toBeNull();
});

it("illustrates each step without adding spoken content or controls", () => {
  const { container } = render(<LandingPageRoute />);
  const section = screen.getByRole("region", { name: "How it works" });
  const cards = within(section).getAllByRole("listitem");
  const titles = [
    "Set your plan",
    "Check before signing",
    "Execution through CoW",
  ];
  const scenes = ["plan", "review", "execution"];

  expect(cards).toHaveLength(3);
  cards.forEach((card, index) => {
    expect(
      within(card).getByRole("heading", { level: 3, name: titles[index] }),
    ).toBeVisible();
    const scene = card.querySelector(`.landing-step-scene-${scenes[index]}`);
    expect(scene).toHaveAttribute("aria-hidden", "true");
    expect(scene).toHaveTextContent(`0${index + 1}`);
    expect(scene?.querySelector("a, button, input, [tabindex]")).toBeNull();
  });
  expect(container.querySelector(".landing-rig")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  expect(screen.getByText(/Execution is not guaranteed/)).toBeVisible();
  expect(
    within(cards[2]).getByText(/if the order can be filled within its terms/),
  ).toBeVisible();
});

it("provides an addressable FAQ with expandable technical answers", () => {
  render(<LandingPageRoute />);

  const faq = screen.getByRole("region", {
    name: "Frequently asked questions",
  });
  expect(faq).toHaveAttribute("id", "faq");

  const oracleQuestion = within(faq).getByRole("button", {
    name: "Which oracles are used, and what should I check?",
  });
  expect(oracleQuestion).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(oracleQuestion);
  expect(oracleQuestion).toHaveAttribute("aria-expanded", "true");
  expect(
    within(faq).getByText(/configured ETH or USD price-feed route/),
  ).toBeVisible();
  expect(
    within(faq).getByText(/ETH feeds when both configured tokens have them/),
  ).toBeVisible();
  fireEvent.click(oracleQuestion);
  expect(oracleQuestion).toHaveAttribute("aria-expanded", "false");

  const networkQuestion = within(faq).getByRole("button", {
    name: "Which tokens and networks can I use?",
  });
  fireEvent.click(networkQuestion);
  expect(
    within(faq).getByText(/BNB Chain, Linea, Plasma, Robinhood, and Sepolia/),
  ).toBeVisible();
  expect(
    within(faq).getByText(/approved oracle routes depend on the network/),
  ).toBeVisible();
});

it("explains trigger and limit prices, delayed fills, and fixed order terms", () => {
  render(<LandingPageRoute />);

  const question = screen.getByRole("button", {
    name: "Is the trigger price my sale price?",
  });
  expect(question).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(question);
  expect(question).toHaveAttribute("aria-expanded", "true");

  const answer = screen.getByRole("region", {
    name: "Is the trigger price my sale price?",
  });
  expect(answer).toBeVisible();
  expect(answer).toHaveTextContent(
    "The trigger price is the oracle condition that makes an order eligible to execute.",
  );
  expect(answer).toHaveTextContent(
    "The limit price is the minimum sale price set by your minimum buy amount.",
  );
  expect(answer).toHaveTextContent(
    "If the price falls below the limit before execution, the order waits for recovery to at least the limit while the oracle price is below the trigger.",
  );
  expect(answer).toHaveTextContent(
    "Within that range, execution is expected soon, subject to sufficient funds, approvals, and liquidity.",
  );
  expect(answer).toHaveTextContent(
    "Open a support ticket if the order stays unfilled for a prolonged time.",
  );
  expect(answer).toHaveTextContent(
    "Higher slippage lowers the minimum price and improves the chance of execution, but does not guarantee a fill.",
  );
  expect(answer).toHaveTextContent(
    "Placed order terms are fixed; cancel and replace the order to change them.",
  );
});

it("keeps execution details without a separate disclosures section", () => {
  render(<LandingPageRoute />);

  expect(
    screen.queryByRole("heading", { name: "Risks and legal disclosures" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByText(
      /This app creates orders. CoW Protocol is responsible for execution/,
    ),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: /Read the Composable CoW docs/i }),
  ).toHaveAttribute(
    "href",
    "https://docs.cow.fi/cow-protocol/reference/contracts/periphery/composable-cow",
  );
});
