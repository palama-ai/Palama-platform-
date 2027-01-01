import {
  BriefcaseBusiness, Code2, Coffee, Users, House, Mail, FileSpreadsheet, FileCheck2,
  Terminal, FileCode2, CircleCheck, PanelsTopLeft, Layers, FolderCheck, CalendarDays,
  ListChecks, NotebookPen, Clock3, type LucideIcon,
} from "lucide-react";
import type { CaseId, Copy } from "./copy";

type Workflow = {
  id: CaseId;
  icon: LucideIcon;
  product: string;
  path: string;
  steps: [LucideIcon, LucideIcon, LucideIcon];
};

export const workflows: Workflow[] = [
  { id: "business", icon: BriefcaseBusiness, product: "Palama Co-Worker", path: "/download", steps: [Mail, FileSpreadsheet, FileCheck2] },
  { id: "developers", icon: Code2, product: "Palama Co-Worker", path: "/download", steps: [Terminal, FileCode2, CircleCheck] },
  { id: "personal", icon: Coffee, product: "Palama Browser", path: "/browser", steps: [PanelsTopLeft, Layers, FolderCheck] },
  { id: "teams", icon: Users, product: "Palama Co-Worker", path: "/download", steps: [CalendarDays, ListChecks, NotebookPen] },
  { id: "home", icon: House, product: "Milo", path: "/milo", steps: [ListChecks, Users, Clock3] },
];

const terminal = [
  "$ npm test -- cart\nFAIL  cart.test.ts\n× empty cart returns zero\n  Expected 0, received NaN",
  "  function average(items) {\n+   if (!items.length) return 0\n    return sum(items) / items.length\n  }",
  "$ npm test -- cart\nPASS  cart.test.ts\n✓ empty cart returns zero\n✓ averages item prices\n2 passed  ·  0 failed",
];

type Sample = { file: string; rows: string[][]; code?: string };
export function sample(id: CaseId, stage: number, c: Copy): Sample {
  switch (id) {
    case "business": {
      const vendors = ["Studio North", "Atlas Print", "Relay"];
      const totals = ["$420", "$185", "$240"];
      const rows = vendors.map((vendor, index) => {
        const ref = "INV-" + (104 + index);
        if (stage === 0) return [vendor, ref + ".pdf", totals[index]];
        if (stage === 1) return [ref, totals[index], index === 2 ? "$210" : totals[index]];
        return [vendor, totals[index], index === 2 ? c.review : c.matched];
      });
      return { file: ["Gmail", "Expenses.xlsx", "Review.xlsx"][stage], rows };
    }
    case "developers":
      return { file: stage === 1 ? "src/cart.ts" : "Terminal", code: terminal[stage], rows: [] };
    case "personal": {
      const { tabs, topics, counts } = c;
      const rows = stage === 0 ? tabs.map((tab, i) => [tab, topics[[0, 1, 0, 2][i]]])
        : topics.map((topic, i) => [topic, stage === 1 ? [tabs[0] + " · " + tabs[2], tabs[1], tabs[3]][i] : counts[i ? 1 : 0]]);
      return { file: stage === 1 ? c.groups : "Palama Browser", rows };
    }
    case "teams": {
      const people = ["Maya", "Sam", "Noah"];
      return { file: c.teamFiles[stage], rows: c.tasks.map((task, i) => {
        if (stage === 0) return [task, people[i] + " · " + c.days[i]];
        if (stage === 1) return [people[i], task + " · " + c.days[i]];
        return [c.days[i], people[i] + " · " + task];
      }) };
    }
    case "home":
      return { file: c.homeFiles[stage], rows: c.chores.map((task, i) => {
        if (stage === 0) return [task, c.times[i]];
        return [c.family[i], stage === 1 ? task : task + " · " + c.times[i]];
      }) };
  }
}
