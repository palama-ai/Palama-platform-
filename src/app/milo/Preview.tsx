"use client";

import { useState } from "react";
import { ArrowDown, ArrowRight, Bell, CalendarDays, Heart, Mail, RotateCcw } from "lucide-react";
import Milo from "./Milo";
import s from "./milo.module.css";

const moments = [
  { icon: CalendarDays, label: "Morning plans", time: "8:15 AM",
    question: "Do I have time for a run before my first call?",
    reply: "Your first call is at 10. A 30-minute run now leaves you over an hour to get ready.",
    action: "Remind me at 9:50", done: "I’ll give you a heads-up ten minutes before the call." },
  { icon: Mail, label: "Email", time: "1:20 PM",
    question: "Did the hotel confirm our booking?",
    reply: "Yes, your room is confirmed for Friday. Check-in starts at 3 PM, and breakfast is included.",
    action: "Show the booking details", done: "Friday to Sunday · Two nights · Double room. Check out by 11 AM." },
  { icon: Heart, label: "Memory", time: "4:30 PM",
    question: "What was that cake Dad liked last year?",
    reply: "The lemon cake from Nora’s. You saved a note about it after his birthday.",
    action: "Remind me to order it tomorrow", done: "Tomorrow at 9 AM, I’ll remind you to order Dad’s lemon cake." },
  { icon: Bell, label: "Reminders", time: "6:00 PM",
    question: "I’m still working. Can you nudge me to take a break?",
    reply: "You’ve got a free half hour before dinner. How about a walk?",
    action: "Give me ten minutes", done: "I’ll remind you to step outside at 6:10 PM." },
];

export default function Preview() {
  const [index, select] = useState(0);
  const [answered, answer] = useState(false);
  const current = moments[index];
  return (
    <>
      <section className={s.hero}>
        <svg className={s.sky} aria-hidden="true" viewBox="0 0 1440 800" preserveAspectRatio="xMidYMid slice">
          {Array.from({ length: 390 }, (_, i) => (
            <circle key={i} cx={(i * 877.3) % 1440} cy={(i * i * 7.13) % 740}
              r={i % 19 === 0 ? 1.25 : .65} fill="#deecff" opacity={.18 + (i % 9) * .075} />
          ))}
        </svg>
        <div className={s.intro}>
          <h1>Milo</h1>
          <p>Your personal AI assistant. Talk through your plans, catch up on email, and remember the little things.</p>
          <a href="#preview" className={s.cta}>Try a conversation <ArrowDown size={17} /></a>
        </div>
        <div className={s.stage}>
          <span className={s.label}>Coming soon</span>
          <Milo />
        </div>
      </section>
      <section className={s.demo} id="preview">
        <h2>A day with Milo</h2>
        <p>Choose a moment to try a sample conversation.</p>
        <div className={s.choices} role="group" aria-label="Sample conversations">
          {moments.map(({icon: Icon, label}, i) => (
            <button key={label} aria-pressed={i === index} onClick={() => { select(i); answer(false); }}>
              <Icon size={17} />{label}
            </button>
          ))}
        </div>
        <div className={s.window} aria-live="polite">
          <div className={s.thread} key={index}>
            <div className={s.time}>Milo · {current.time}</div>
            <div className={s.question}>{current.question}</div>
            <div className={s.reply}>{current.reply}</div>
            {answered && <>
              <div className={s.question}>{current.action}</div>
              <div className={s.reply}>{current.done}</div>
            </>}
            <button className={s.action} onClick={() => answer(!answered)}>
              {answered ? <>Replay example <RotateCcw size={15}/></> : <>{current.action} <ArrowRight size={16}/></>}
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
