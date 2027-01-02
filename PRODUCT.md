# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
A brand or marketing manager with a campaign budget, deciding at work which creators to pay. The design is for
them first. EnCode 2027 judges also view it and should see a credible working tool.

## Product Purpose
Type a goal and a budget, get a one-page plan (whom to pay, how much, how many views to count on, what was given
up, what would prove it wrong), push back in plain words, approve.

## Positioning
Says what you can count on as well as the middle estimate, and states what would prove the plan wrong.

## Capabilities and Constraints
Static vanilla HTML, CSS and JS in `app/`, no build step except `pipeline/bundle.py` (one-file `preview.html`,
must keep working offline). Where a chat model address is set, what the manager types (and the plan's figures)
may be sent to a chat model on Cloudflare to be read and answered; buttons send nothing. Without it, as in
`preview.html`, or when it fails, the rules in the browser still work and nothing typed leaves it. Creators are
numbered, not named; prices are simulated. Currency is rupees in lakh and crore. Deadline: submission 6 January 2027.

## Brand Commitments
Name: Spend It Right. Voice: plain first person ("I expect..."). The manager should not feel sold to.
Avoid: grids of dashboard stat tiles; playful, loud styling.

## Evidence on Hand
Real forecasts from the YouNiverse dataset (CC BY 4.0). No customers or testimonials; do not invent any.

## Accessibility & Inclusion
User decision for this project: no accessibility work. Existing accessibility features are not to be removed.
