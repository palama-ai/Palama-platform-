import {
  BriefcaseBusiness, Code2, Coffee, Users, Mail, FileSpreadsheet, FileCheck2,
  Terminal, FileCode2, CircleCheck, PanelsTopLeft, Layers, FolderCheck, CalendarDays,
  ListChecks, NotebookPen, type LucideIcon,
} from "lucide-react";

type Step = { icon: LucideIcon; title: string; detail: string; file: string; rows: string[][] };
type Workflow = {
  id: string;
  name: string;
  icon: LucideIcon;
  title: string;
  prompt: string;
  steps: [Step, Step, Step];
};

export const workflows = [
  {
    id: "business", name: "Business", icon: BriefcaseBusiness, title: "Reconcile invoices",
    prompt: "Match this week’s invoice attachments in Gmail against my expense sheet. Flag anything that doesn’t match.",
    steps: [
      { icon: Mail, title: "Collect invoices", detail: "Find invoice PDFs in Gmail and read each vendor, reference and total.", file: "Gmail / Attachments",
        rows: [["Studio North", "INV-104.pdf", "$420"], ["Atlas Print", "INV-105.pdf", "$185"], ["Relay", "INV-106.pdf", "$240"]] },
      { icon: FileSpreadsheet, title: "Compare amounts", detail: "Match invoice numbers to the expense sheet and compare each total.", file: "Expenses.xlsx",
        rows: [["INV-104", "$420", "$420"], ["INV-105", "$185", "$185"], ["INV-106", "$240", "$210"]] },
      { icon: FileCheck2, title: "Flag discrepancies", detail: "Highlight the $30 difference for review and keep the original entries intact.", file: "Invoice review.xlsx",
        rows: [["Studio North", "$420", "Matched"], ["Atlas Print", "$185", "Matched"], ["Relay", "$240", "Review"]] },
    ],
  },
  {
    id: "developers", name: "Developers", icon: Code2, title: "Fix a failing test",
    prompt: "Find out why the cart test fails for an empty order. Fix the calculation and run the tests again.",
    steps: [
      { icon: Terminal, title: "Reproduce the failure", detail: "Run the cart tests in the local terminal and isolate the failing assertion.", file: "Terminal",
        rows: [["$ npm test -- cart"], ["FAIL  cart.test.ts"], ["× empty cart returns zero"], ["  Expected 0, received NaN"]] },
      { icon: FileCode2, title: "Patch the calculation", detail: "Read the failing function and handle empty carts before dividing by the item count.", file: "src/cart.ts",
        rows: [["  function average(items) {"], ["+   if (!items.length) return 0"], ["    return sum(items) / items.length"], ["  }"]] },
      { icon: CircleCheck, title: "Verify the fix", detail: "Run the cart suite again and show the results alongside the changed file.", file: "Terminal",
        rows: [["$ npm test -- cart"], ["PASS  cart.test.ts"], ["✓ empty cart returns zero"], ["✓ averages item prices"], ["2 passed  ·  0 failed"]] },
    ],
  },
  {
    id: "personal", name: "Personal", icon: Coffee, title: "Organize open tabs",
    prompt: "Group my open Edge tabs by topic. Keep pinned tabs where they are and don’t close anything.",
    steps: [
      { icon: PanelsTopLeft, title: "Find the open window", detail: "Identify the Edge window with your tabs and read the visible tab titles.", file: "Microsoft Edge",
        rows: [["Train times", "Travel"], ["Recipe ideas", "Cooking"], ["Hotel map", "Travel"], ["Design notes", "Reading"]] },
      { icon: Layers, title: "Group related tabs", detail: "Put the train and hotel pages together and keep recipes and reading separate.", file: "Tab groups",
        rows: [["Travel", "Train times, Hotel map"], ["Cooking", "Recipe ideas"], ["Reading", "Design notes"]] },
      { icon: FolderCheck, title: "Check the tab strip", detail: "Verify that every page is still open and pinned tabs stayed in place.", file: "Microsoft Edge",
        rows: [["Travel", "2 tabs"], ["Cooking", "1 tab"], ["Reading", "1 tab"]] },
    ],
  },
  {
    id: "teams", name: "Teams", icon: Users, title: "Draft a team update",
    prompt: "Turn the launch meeting notes in Google Drive into a Notion update with owners and due dates. Leave it as a draft.",
    steps: [
      { icon: CalendarDays, title: "Read the notes", detail: "Find the latest launch meeting notes in Drive and identify the decisions.", file: "Launch meeting notes",
        rows: [["Decision", "Keep Friday’s launch date"], ["Design", "Maya to check the mobile layout"], ["Engineering", "Sam to verify the release build"]] },
      { icon: ListChecks, title: "Extract action items", detail: "Pair each agreed task with its owner and deadline from the notes.", file: "Action items",
        rows: [["Maya", "Review mobile layout · Tue"], ["Sam", "Verify release build · Wed"], ["Noah", "Prepare launch copy · Thu"]] },
      { icon: NotebookPen, title: "Prepare the draft", detail: "Write the update in Notion and leave it unpublished for the team to review.", file: "Notion / Draft",
        rows: [["Tuesday", "Maya · Review mobile layout"], ["Wednesday", "Sam · Verify release build"], ["Thursday", "Noah · Prepare launch copy"]] },
    ],
  },
] satisfies Workflow[];
