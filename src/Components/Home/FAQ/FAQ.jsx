import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/Components/ui/accordion";

const faqs = [
  { question: "What kinds of care can I find?", answer: "Care.IO lists services for child care, elderly care, and other in-home support. The services page shows the categories and prices currently available." },
  { question: "How do I make a booking?", answer: "Choose a service, duration, location, date, and start time. Care.IO checks verified caregiver availability before opening secure Stripe Checkout. Payment must be confirmed before the booking enters the request queue." },
  { question: "When is a booking confirmed?", answer: "The payment status changes only after a verified Stripe webhook confirms payment. After that, operations can assign an eligible caregiver and the booking appears in your account." },
  { question: "Can I cancel a paid booking?", answer: "Paid bookings cannot currently be cancelled online. The platform does not yet process refunds, so review the details carefully before paying." },
  { question: "How are caregiver profiles reviewed?", answer: "Caregiver applications are reviewed by Care.IO operations. Approved profiles can become visible for matching; required identity documents are stored privately." },
];

export default function FAQ() {
  return (
    <section className="care-section care-container">
      <div className="grid gap-10 lg:grid-cols-[.75fr_1.25fr]">
        <div><p className="care-kicker">Good to know</p><h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#142b3d] sm:text-4xl">A few helpful answers.</h2><p className="care-copy mt-4">If you’re choosing a service for the first time, start with the details below.</p></div>
        <Accordion type="single" collapsible className="space-y-3">
          {faqs.map((faq, index) => <AccordionItem key={faq.question} value={`faq-${index}`} className="rounded-2xl border border-slate-200 bg-white px-5"><AccordionTrigger className="py-5 text-left text-base font-semibold text-slate-900 hover:text-blue-700 hover:no-underline">{faq.question}</AccordionTrigger><AccordionContent className="pb-5 text-sm leading-7 text-slate-600">{faq.answer}</AccordionContent></AccordionItem>)}
        </Accordion>
      </div>
    </section>
  );
}
