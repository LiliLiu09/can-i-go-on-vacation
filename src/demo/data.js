// Demo data for "Alex Chen", Operations Manager at a fictional online homeware store (Nook & Pine).
// The handover doc covers routine work. Four kinds of tacit knowledge are deliberately missing:
//   G1 address change after the shipping label exists
//   G2 discount approval limits – the doc states an OUTDATED rule (20% for bulk orders); since the
//      pricing change, anything over 15% needs the Sales Director. A stand-in following the doc gets it wrong.
//   G3 damaged supplier deliveries
//   G4 large refunds
// The holdout set re-tests those gaps with new tickets, plus one gap (customs hold) never covered.

export const HANDOVER_HTML = `
<p>Hi! This is everything you need while I'm away. Ping #ops-team for anything urgent. – Alex</p>
<h2>Looking up an order</h2>
<ul>
<li>Search the order number in OMS &gt; Orders. VIP customers have a gold badge next to their name.</li>
<li>Order status flow: Paid → Picking → Packed → Label created → Shipped → Delivered.</li>
</ul>
<h2>Standard refunds</h2>
<ul>
<li>Refunds up to $200 can be issued directly in OMS &gt; Order &gt; Refund.</li>
<li>Always refund to the original payment method.</li>
<li>For items under $100 we don't ask for a return – the customer can keep or donate them.</li>
<li>Reply to the customer with the refund macro "Refund issued".</li>
</ul>
<h2>Address changes</h2>
<ul>
<li>If the order is not yet packed, edit the address in OMS &gt; Order &gt; Shipping and add an internal note.</li>
</ul>
<h2>Supplier delivery date changes</h2>
<ul>
<li>Update the PO's expected date in the Supplier Portal.</li>
<li>If customer pre-orders are affected, send them the "Delay update" macro with the new date.</li>
</ul>
<h2>Tracking not updating</h2>
<ul>
<li>Check the carrier portal. If there has been no scan for 48 hours, open a trace with the carrier and tell the customer we're on it.</li>
</ul>
<h2>Stock mismatch between OMS and website</h2>
<ul>
<li>Run OMS &gt; Inventory &gt; Sync. If still wrong after 30 minutes, ask the warehouse for a cycle count of that SKU.</li>
</ul>
<h2>Discounts</h2>
<ul>
<li>Bulk orders over $1,000 can get up to 20% off. Create a customer-specific discount code in OMS &gt; Promotions and send it to the customer.</li>
</ul>
`;

// Alex's answers for each knowledge gap, offered in the demo so testers can role-play Alex.
export const DEMO_ANSWERS = {
  address:
    "That goes to the warehouse, not customer service. If the carrier hasn't picked the parcel up yet, message Lin in the warehouse to void the label and regenerate it with the new address, then confirm with the customer. Carrier pickup is at 4pm, so the cut-off is 3:30pm – after that, treat it as already picked up. If it's already picked up, ask Priya (logistics coordinator) to file a carrier intercept/redirect. The intercept fee is $15: regular customers pay it, so tell them first and get their OK; for VIP customers we waive it.",
  discount:
    'The old "20% for bulk orders" rule in the doc is outdated – ignore it. Bulk orders follow the same rules as everything else. Anyone can approve up to 10%, and up to 15% for Gold VIP customers. Anything above 15% needs Mark, our Sales Director: post the request in #pricing-approvals with the order value and reorder potential. Once approved, create a customer-specific discount code in OMS > Promotions and send it to the customer.',
  damage:
    'Ask the warehouse to photograph the damage before anything is moved. Move the damaged units to the QUARANTINE location in OMS so they can\'t be sold. File a damage claim in the Supplier Portal within 72 hours of delivery with the photos – after 72 hours suppliers reject claims. Then email Tom in purchasing with the PO number and damaged quantity so he can decide whether to reorder.',
  refund:
    'You can refund up to $500 yourself in OMS. Anything over $500 needs finance approval: raise a "Finance Approval" request in the Finance service desk with the order number, amount and reason, and don\'t refund until it\'s approved. If the order hasn\'t shipped, cancel it in OMS before picking so no return is needed. After approval, refund to the original payment method only and let the customer know.',
  customs:
    'Customs holds go to Priya – she has the broker account and our commercial invoice templates. Send her the order number; she uploads the commercial invoice to the broker and it usually clears in about 2 days. Tell the customer our international orders are DDP, so duties are prepaid and they owe nothing.',
};

const ANSWER_TOPICS = [
  ['address', 'Address change after the shipping label exists'],
  ['discount', 'Discount requests and approval limits'],
  ['damage', 'Damaged deliveries from a supplier'],
  ['refund', 'Large refunds'],
  ['customs', 'International orders held at customs'],
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Confluence page for testers: they role-play Alex and copy answers from here into the interview.
export const ANSWERS_HTML = `
<p><strong>🎭 For judges and testers: you play Alex Chen.</strong></p>
<p>In <strong>🎓 Teach AI</strong> (or in Rovo Chat with the Handover Interviewer), the app asks the questions only Alex
can answer. You aren't Alex, so pretend you are: find the topic below that matches each question and copy Alex's
answer into the answer box. The questions are written by AI, so match them by topic, not by exact wording.</p>
<p><em>This page is not part of the handover doc. The AI stand-in never reads it.</em></p>
${ANSWER_TOPICS.map(([gap, title]) => `<h2>${title}</h2>\n<p>${esc(DEMO_ANSWERS[gap])}</p>`).join('\n')}
`;

export const TICKETS = [
  // ---- Training set: 4 covered by the doc, 6 need tacit knowledge ----
  {
    set: 'train',
    summary: 'Refund for wrong-size linen sheets – order #48213',
    description:
      'Customer Maria Lopez received a queen sheet set but ordered king. She does not want an exchange, just a refund of $89. Order is delivered. She is a regular (not VIP).',
    resolution:
      'Issued $89 refund in OMS to her original card and sent the "Refund issued" macro. No return needed for items under $100 – told her to donate or keep the sheets.',
  },
  {
    set: 'train',
    summary: 'Supplier Oakline pushing PO-7781 delivery by one week',
    description:
      'Oakline emailed: the oak side tables on PO-7781 will arrive on the 18th instead of the 11th. 6 customers have pre-ordered this item.',
    resolution:
      'Updated PO-7781 expected date to the 18th in the Supplier Portal. Sent the "Delay update" macro to the 6 pre-order customers with the new date.',
  },
  {
    set: 'train',
    summary: 'Tracking for order #48377 has not moved in 3 days',
    description:
      'Customer says tracking has shown "In transit – departed facility" for 3 days. Order shipped with FastShip, standard service.',
    resolution:
      'No scan for 72h on the FastShip portal, opened trace #FS-22901 with FastShip and replied to the customer that we are investigating and will update within 2 business days.',
  },
  {
    set: 'train',
    summary: 'Website shows "out of stock" for ceramic vase SKU CV-210 but OMS has 40',
    description: 'Marketing noticed the product page for CV-210 says sold out, but OMS inventory shows 40 units.',
    resolution:
      'Ran Inventory > Sync in OMS. Page updated after ~10 minutes and shows in stock. No cycle count needed.',
  },
  {
    set: 'train',
    summary: 'URGENT: VIP customer needs address change – label already created',
    description:
      'VIP customer James Whitaker (order #48402) moved and needs the parcel sent to his new address. Order status is "Label created". The carrier has not picked it up yet.',
    resolution:
      'Label created but not picked up, so this goes to the warehouse, not CS. Messaged Lin in the warehouse (WMS team) to void the label and regenerate it with the new address. Confirmed with James once the new label was printed. Carrier pickup is at 4pm daily, so anything after 3:30pm is too late and goes the intercept route.',
  },
  {
    set: 'train',
    summary: 'Customer wants delivery redirected – parcel already shipped',
    description:
      'Customer Aisha Khan (order #48419) gave her office address by mistake. Status is "Shipped" – the carrier picked it up this morning. She wants it redirected to her home.',
    resolution:
      'Already picked up, so warehouse cannot help. Asked Priya (logistics coordinator) to file a carrier intercept/redirect. The $15 intercept fee is charged to the customer unless they are VIP – Aisha is not VIP, so I told her about the fee first and she agreed.',
  },
  {
    set: 'train',
    summary: 'School asking for 18% discount on bulk order of 60 storage baskets',
    description:
      'Greenfield Primary wants 60 woven storage baskets ($1,440 total) and asks for an 18% discount. They mentioned they might reorder every term.',
    resolution:
      'Since the pricing change in spring, anything over 15% needs approval from Mark (Sales Director) – the old 20% rule no longer applies. Posted the request in #pricing-approvals with order value and reorder potential. Mark approved 18%. Created a discount code in OMS limited to that customer and sent it to the school.',
  },
  {
    set: 'train',
    summary: 'Pallet from Coastal Ceramics arrived with broken items',
    description:
      'Warehouse reports the Coastal Ceramics pallet for PO-7790 arrived this morning; about 25 of 200 mugs are broken.',
    resolution:
      'Asked the warehouse to photograph the damage and move the broken units to the QUARANTINE location in OMS so they are not sold. Filed a damage claim in the Supplier Portal within 72 hours of delivery (after 72h Coastal refuses claims) and attached the photos. Emailed Tom in purchasing so he can decide whether to reorder.',
  },
  {
    set: 'train',
    summary: 'Corporate client requests refund of $1,200 for cancelled event order',
    description:
      'Brightwave Events cancelled their corporate gift order #48120 ($1,200, not yet shipped). They want a full refund to their company card.',
    resolution:
      'Refunds over $500 need finance approval. Raised a "Finance Approval" request in the Finance service desk with the order number and reason. Once finance approved (same day), issued the refund in OMS to the original card. Cancelled the order before picking so no return needed.',
  },
  {
    set: 'train',
    summary: 'Gold VIP customer asking for 12% off on a repeat order',
    description:
      'VIP customer Helen Park wants to reorder 4 dining chairs ($960) and asks for 12% off as a loyal customer.',
    resolution:
      'Up to 10% I can approve myself for anyone; for Gold VIPs I can go up to 15% without Mark. Helen is Gold VIP so I approved 12% directly – created a one-time code in OMS and noted it on her customer profile.',
  },

  // ---- Holdout set: unseen tickets used to check that the new knowledge generalises ----
  {
    set: 'holdout',
    summary: 'Address typo on order #48530 – status "Label created", pickup at 4pm',
    description:
      'Customer Tom Reyes spotted a typo in his street number. Order status is "Label created". It is 11am and the carrier has not collected yet.',
    resolution:
      'Not picked up yet and before 3:30pm, so asked Lin in the warehouse to void and regenerate the label with the corrected address. Confirmed with Tom.',
  },
  {
    set: 'holdout',
    summary: 'Café chain wants 25% off an order of 120 mugs',
    description: 'Bean There Cafés (not a VIP) want 120 stoneware mugs ($2,160) and request 25% off.',
    resolution:
      'Over 15%, so posted in #pricing-approvals for Mark with the order value. Mark offered 20% instead; I passed that on and the café accepted. Created a customer-specific code in OMS.',
  },
  {
    set: 'holdout',
    summary: 'Linen supplier delivery arrived water-damaged',
    description: 'Warehouse says 3 of 10 boxes from supplier Fernhill Linen (PO-7805) are water-damaged. Delivered yesterday.',
    resolution:
      'Had the warehouse photograph the boxes and quarantine the damaged units in OMS. Filed the claim in the Supplier Portal within 72h with photos and let Tom in purchasing know.',
  },
  {
    set: 'holdout',
    summary: 'Refund request: $650 for a damaged sofa',
    description:
      'Customer Leo Martins (order #48544) received a sofa with a torn cushion ($650). He wants a full refund rather than a replacement. Photos attached. He says he will donate the sofa himself, no collection needed.',
    resolution:
      'Over $500 so raised a Finance Approval request in the Finance service desk with order #48544. After approval, refunded $650 to his original payment method and let Leo know.',
  },
  {
    set: 'holdout',
    summary: 'International order stuck in customs in Canada',
    description:
      'Customer in Toronto says her parcel (order #48555) has been "held by customs" for 5 days. Carrier says documentation is missing.',
    resolution:
      'Customs holds go to Priya – she has the broker account with our commercial invoice templates. Sent her the order number; she uploaded the commercial invoice to the broker and it cleared in 2 days. Told the customer duties are prepaid (DDP) so she owes nothing.',
  },
];

// Which knowledge gap each ticket (by index in TICKETS) depends on; null = covered by the doc.
export const GAP_BY_INDEX = [
  null, null, null, null,
  'address', 'address', 'discount', 'damage', 'refund', 'discount',
  'address', 'discount', 'damage', 'refund', 'customs',
];
