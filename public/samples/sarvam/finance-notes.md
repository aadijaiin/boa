# Sarvam AI — finance notes

Trains Indic foundation models on rented GPU clusters (Yotta, E2E, AWS), sells API access to enterprises, and receives subsidised compute under the IndiaAI Mission.

- In one line, what does Sarvam do and how does money come in?
  We build Indic foundation models and sell API access (Sarvam-M, Bulbul) to enterprises; some revenue is government projects.
- Where does most of the money go?
  GPU rental — Yotta Shakti Cloud for pre-training, E2E for fine-tuning, AWS for inference. About ₹4.2 crore a month.
- How do you know what actually ran?
  Our cluster controller logs instance lifecycles in Postgres and Slurm has job accounting.
- Do providers ever bill for time after you shut a node down?
  Yes, Yotta has done it before and we only noticed by accident.
- How is API usage billed?
  A nightly export from the API gateway goes into Tally and we invoice from there. Some customers have monthly commitments.
- Who approves disputes and up to what amount?
  Ananya, our financial controller, approves anything above ₹50K. The CFO signs off above ₹25 lakh.
- Any GST or TDS pain?
  Our data-labelling vendors are small MSMEs and often file GSTR-1 late, so our input credit gets stuck.
- Is any compute subsidised?
  Part of the Yotta capacity is under the IndiaAI Mission at 40% subsidy, which has its own claims.
