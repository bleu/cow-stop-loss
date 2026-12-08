"use client";

import Link from "next/link";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "#/components/ui/accordion";
import { PixelIcon } from "#/components/ui/pixel-icon";

type StepScene = "plan" | "review" | "execution";

const steps = [
  {
    scene: "plan",
    title: "Set your plan",
    description:
      "Connect your wallet, choose a supported token - including tokenized Stock Tokens on Base - and an amount, then set your stop-loss trigger. Check the minimum buy amount and expiry.",
  },
  {
    scene: "review",
    title: "Check before signing",
    description:
      "Verify both oracle feeds and your order terms. Approve token spending if needed, then confirm the setup transaction in your wallet.",
  },
  {
    scene: "execution",
    title: "Execution through CoW",
    description:
      "The oracle condition determines when the order can become executable. CoW Protocol handles execution if the order can be filled within its terms.",
  },
] satisfies { scene: StepScene; title: string; description: string }[];

const questions = [
  {
    id: "what-is-it",
    question: "What is CoW Air Rescue?",
    answer:
      "CoW Air Rescue helps you prepare for market drops without worrying about watching prices around the clock. Create and manage conditional stop-loss orders with triggers you choose. CoW Protocol handles matching and settlement when execution requirements are met. Execution is not guaranteed.",
  },
  {
    id: "execution",
    question: "Who executes my order?",
    answer:
      "CoW Protocol's execution infrastructure handles the trade. This app sets up the conditional order through Composable CoW, CowShed, and a Poller schedule. The interface does not execute the swap itself or guarantee that CoW Protocol will fill it. Valid oracle data, sufficient funds and allowances, available liquidity, the order's limit, and expiry all affect execution.",
  },
  {
    id: "trigger-price",
    question: "Is the trigger price my sale price?",
    answer:
      "Your minimum buy amount sets the lowest amount you agree to receive. The trigger price is the oracle condition that makes an order eligible to execute. The limit price is the minimum sale price set by your minimum buy amount. If the price falls below the limit before execution, the order waits for recovery to at least the limit while the oracle price is below the trigger. Within that range, execution is expected soon, subject to sufficient funds, approvals, and liquidity. Open a support ticket if the order stays unfilled for a prolonged time. Higher slippage lowers the minimum price and improves the chance of execution, but does not guarantee a fill. Placed order terms are fixed; cancel and replace the order to change them. The displayed market price is an oracle reference, not a firm quote. Orders can fill partially if allowed or expire.",
  },
  {
    id: "oracles",
    question: "Which oracles are used, and what should I check?",
    answer:
      "The app uses a configured ETH or USD price-feed route and divides the sell price by the buy price. It uses ETH feeds when both configured tokens have them; otherwise it uses USD feeds. Review both feed contract addresses, the network, underlying assets, quote currency, price direction, decimals, and maximum data age before signing. There is no custom-feed picker. Freshness checks do not prove a feed is correct or will remain accurate.",
  },
  {
    id: "networks",
    question: "Which tokens and networks can I use?",
    answer:
      "This Stocks Maxxing build supports Base only. The supported sell tokens, fixed buy token, and approved oracle routes depend on the current catalog. New-order availability can be limited while a token has no approved route. The creation form follows your connected wallet's network. Always check token contract addresses and the network in your order review.",
  },
  {
    id: "stock-tokens",
    question: "Can I set a stop-loss for Stock Tokens?",
    answer:
      "Yes. On Base, you can sell supported Coinbase tokenized stocks (AAPLc, AMZNc, CRCLc, INTCc, METAc, MSFTc, MSTRc, NVDAc, SNDKc, SPCXc, TSLAc) into native USDC. Their Chainlink price feeds update only during a 24/5 session. A stop-loss can still execute after the market closes while both prices are within the order's freshness timeout. If either price becomes stale, the order cannot trigger until both prices are fresh again.",
  },
  {
    id: "approvals",
    question: "What do token approvals allow?",
    answer:
      "Setup can require spending allowances for the Poller and the CoW vault relayer through your CowShed. Review each spender and amount in your wallet, especially unlimited approvals. An approval does not reserve tokens for an order. Insufficient funds or allowances can prevent execution. Cancelling an order does not revoke its token approvals.",
  },
  {
    id: "cancel",
    question: "Can I cancel an order?",
    answer:
      "You can request cancellation while your order is still open. Supported open or partially filled orders can be cancelled from their details page. Connect the order's wallet on the order's network and confirm the cancellation transaction. The order may still execute before that transaction is confirmed. Completed fills cannot be undone.",
  },
  {
    id: "fees-expiry",
    question: "Are there fees, and when does an order expire?",
    answer:
      "Approval, setup, and cancellation transactions can cost network gas. CoW Protocol execution fees can also apply. Review the transaction and order terms rather than assuming the trade is free. You choose an expiry during setup; the current choices range from 30 minutes to 1 year, with 1 year selected by default. An order that expires before a fill will not complete that trade.",
  },
  {
    id: "risks",
    question: "Does a stop-loss order guarantee protection?",
    answer:
      "A stop-loss helps you plan your response to a price drop, but it cannot guarantee protection. Oracle faults or delays, sharp price changes, a token depeg, low liquidity, network failures, and smart-contract faults can cause unexpected triggers, failed execution, or losses. This interface and CoW Protocol are separate parts of the process. Assess whether the order and its dependencies are suitable for you.",
  },
];

function LandingStepScene({
  scene,
  number,
}: {
  scene: StepScene;
  number: number;
}) {
  return (
    <div
      className={`landing-step-scene landing-step-scene-${scene}`}
      aria-hidden="true"
    >
      <span className="landing-step-number">0{number}</span>
    </div>
  );
}

function OpenAppLink() {
  return (
    <Link
      href="/app"
      className="pixel-control rescue-primary-button landing-app-link"
    >
      Open app <PixelIcon name="arrow-right" className="size-4" />
    </Link>
  );
}

export function LandingPage() {
  return (
    <main id="main-content" className="air-rescue-page rescue-landing">
      <div className="landing-content">
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-hero-copy">
            <p className="rescue-eyebrow">
              CoW Air Rescue / Stocks Maxxing on Base
            </p>
            <h1 id="landing-title">
              A safety net
              <br />
              <span>for your Stock Tokens.</span>
            </h1>
            <p className="landing-intro">
              Set your exit plan on your terms: define stop-loss conditions
              ahead of time for Coinbase&apos;s tokenized stocks on Base, so you
              don&apos;t have to watch every market move. Orders execute
              through CoW Protocol when your conditions and execution
              requirements are met.
            </p>
            <div className="landing-actions">
              <OpenAppLink />
              <a className="landing-text-link" href="#how-it-works">
                How it works <PixelIcon name="arrow-right" className="size-4" />
              </a>
            </div>
            <p className="landing-hero-note">
              Your trigger sets a condition. Execution is not guaranteed.
            </p>
          </div>
          <div className="landing-scene" aria-hidden="true">
            <div className="rescue-hero-cow landing-passenger" />
            <span className="landing-scene-label">
              A little planning. More peace of mind.
            </span>
          </div>
        </section>

        <section
          id="how-it-works"
          className="landing-section"
          aria-labelledby="how-it-works-title"
        >
          <div className="landing-section-heading">
            <p className="rescue-eyebrow">Set your safety net</p>
            <h2 id="how-it-works-title">How it works</h2>
            <p>
              Choose your trigger, minimum amount to receive, and expiry. Review
              everything before you sign.
            </p>
          </div>
          <ol className="landing-steps">
            {steps.map((step, index) => (
              <li className="rescue-panel landing-step" key={step.title}>
                <LandingStepScene scene={step.scene} number={index + 1} />
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          className="rescue-panel landing-technical landing-section"
          aria-labelledby="technical-title"
        >
          <div className="landing-section-heading">
            <p className="rescue-eyebrow">Under the parachute</p>
            <h2 id="technical-title">Know what your order depends on</h2>
            <p>
              This app creates orders. CoW Protocol is responsible for
              execution. An oracle trigger alone does not guarantee a trade.
            </p>
            <a
              className="landing-text-link"
              href="https://docs.cow.fi/cow-protocol/reference/contracts/periphery/composable-cow"
              target="_blank"
              rel="noopener noreferrer"
            >
              Read the Composable CoW docs
              <PixelIcon name="external-link" className="size-4" />
            </a>
            <div className="landing-rig" aria-hidden="true">
              <span className="landing-rig-line landing-rig-line-left" />
              <span className="landing-rig-passenger" />
              <span className="landing-rig-line landing-rig-line-right" />
            </div>
          </div>
          <dl className="landing-dependencies">
            <div>
              <dt>Oracle condition</dt>
              <dd>
                The sell and buy feeds provide a reference price for the
                trigger. Check both feed addresses in the order review,
                including their network, assets, quote direction, decimals, and
                data age.
              </dd>
            </div>
            <div>
              <dt>Execution limit</dt>
              <dd>
                The minimum buy amount limits the trade you accept. A trigger
                can be reached without a fill at that limit. The oracle
                reference price is not an executable quote.
              </dd>
            </div>
            <div>
              <dt>Order setup</dt>
              <dd>
                Composable CoW, CowShed, and the Poller schedule support the
                conditional order. Funds, spending allowances, and a valid
                expiry are required for execution.
              </dd>
            </div>
          </dl>
        </section>

        <section
          id="faq"
          className="landing-section landing-faq"
          aria-labelledby="faq-title"
        >
          <div className="landing-section-heading">
            <p className="rescue-eyebrow">Before you take off</p>
            <h2 id="faq-title">Frequently asked questions</h2>
            <p>Understand your order and stay in control.</p>
          </div>
          <div className="rescue-panel landing-faq-panel">
            <Accordion type="single" collapsible>
              {questions.map(({ id, question, answer }) => (
                <AccordionItem key={id} value={id}>
                  <AccordionTrigger className="landing-faq-trigger">
                    {question}
                  </AccordionTrigger>
                  <AccordionContent className="landing-faq-answer">
                    {answer}
                    {id === "risks" && (
                      <>
                        {" "}
                        Read the{" "}
                        <Link
                          href="/terms"
                          className="underline underline-offset-4"
                        >
                          Terms
                        </Link>
                        .
                      </>
                    )}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        <section className="landing-closing" aria-labelledby="closing-title">
          <h2 id="closing-title">Make a plan before you need it.</h2>
          <p>
            Set your conditions now, so you&apos;re prepared when the market
            moves.
          </p>
          <OpenAppLink />
        </section>
      </div>
    </main>
  );
}
