# Neobrutalism components

This is the full catalog. Match the feature against every row before creating a component. Docs: https://www.neobrutalism.dev/docs. Install with `pnpm dlx shadcn@latest add https://neobrutalism.dev/r/<slug>.json`. Read `https://www.neobrutalism.dev/docs/<slug>` for the props of that component.

## Close choices

| The feature needs | Use | Leave alone |
|---|---|---|
| A click that changes data | Button | A styled `<button>` or `<div>` |
| A click that goes to a route | `buttonVariants` on `next/link` | `Button` with `render` |
| Several actions in one control | Button Group | A row of custom buttons |
| Typed text | Input, or Textarea when it wraps | A styled `<input>` |
| Label, hint, and error around a control | Field and Form | A hand-built form row |
| On or off | Switch | A checkbox styled as a switch |
| Several independent checks | Checkbox | A switch per option |
| Exactly one of a few options | Radio Group, or Toggle Group when they are buttons | A row of buttons that track their own pressed state |
| A short known list | Select, or Native Select for a plain menu | A custom dropdown |
| A list the user searches | Combobox | Select plus a separate search field |
| Actions from a query | Command | Combobox for navigation |
| "Are you sure?" | Alert Dialog | Dialog for a confirmation |
| Content the user reads or edits, then closes | Dialog | A custom modal |
| A panel from the edge | Sheet, or Drawer on a phone | A fixed `<div>` |
| A menu of actions | Dropdown Menu | A popover full of buttons |
| A hint on hover or focus | Tooltip | A title attribute styled as a card |
| Sections of one screen | Tabs | Several routes, or an accordion |
| One block that opens | Collapsible | Accordion for a single block |
| Records | Table, or Data Table when they sort or filter | Div rows |
| No records | Empty | A paragraph that says nothing is here |
| Loading | Skeleton for layout, Spinner for a control | A custom pulse block |
| A status | Badge | A colored span |
| A person or store | Avatar | An `<img>` in a circle |
| A mix, store, or post surface | Card, or Image Card when the image is the content | A bordered div |
| A message that stays on the page | Alert | Toast for something that stays |
| A message that goes away | Toast | Alert for a flash |
| Moving through pages of results | Pagination | Sliced buttons |
| Where the user is | Breadcrumb | A back link styled as a path |
| The app's main navigation | Sidebar, or Navigation Menu for a top bar | A custom nav chrome |
| A date | Date Picker, with Calendar inside it | An `<input type="date">` |
| A numeric range | Slider | A number input styled as a track |
| A chat line | Bubble and Message, Message Scroller when the list moves | Custom chat bubbles |
| A score | Stars | A row of icons |
| A file the user attached | Attachment | A custom chip |

| Need | Component | Slug |
|---|---|---|
| Action | Button | `button` |
| Several actions together | Button Group | `button-group` |
| Text field | Input | `input` |
| Long text | Textarea | `textarea` |
| Field label | Label | `label` |
| Form layout | Field, Form | `field`, `form` |
| Input with an addon | Input Group | `input-group` |
| One-time code | Input OTP | `input-otp` |
| On or off | Switch | `switch` |
| Check | Checkbox | `checkbox` |
| One choice | Radio Group | `radio-group` |
| Pick from a list | Select | `select` |
| Native dropdown | Native Select | `native-select` |
| Searchable pick | Combobox | `combobox` |
| Command palette | Command | `command` |
| Confirm or destructive choice | Alert Dialog | `alert-dialog` |
| Modal content | Dialog | `dialog` |
| Side panel | Sheet | `sheet` |
| Mobile panel | Drawer | `drawer` |
| Menu | Dropdown Menu | `dropdown-menu` |
| Right-click menu | Context Menu | `context-menu` |
| Menu bar | Menubar | `menubar` |
| Small floating panel | Popover | `popover` |
| Hint | Tooltip | `tooltip` |
| Hover preview | Hover Card | `hover-card` |
| Sections | Tabs | `tabs` |
| Stacked disclosure | Accordion | `accordion` |
| One disclosure | Collapsible | `collapsible` |
| Rows of data | Table | `table` |
| Sortable data | Data Table | `data-table` |
| Nothing to show | Empty | `empty` |
| Placeholder | Skeleton | `skeleton` |
| Waiting | Spinner | `spinner` |
| Completion | Progress | `progress` |
| Status chip | Badge | `badge` |
| Person or store image | Avatar | `avatar` |
| Grouped content | Card | `card` |
| Image with a caption | Image Card | `image-card` |
| Inline notice | Alert | `alert` |
| Transient notice | Toast | `toast` |
| Page list | Pagination | `pagination` |
| Path | Breadcrumb | `breadcrumb` |
| Site nav | Navigation Menu | `navigation-menu` |
| App nav | Sidebar | `sidebar` |
| Date grid | Calendar | `calendar` |
| Date field | Date Picker | `date-picker` |
| Range | Slider | `slider` |
| Pressed state | Toggle | `toggle` |
| One pressed option | Toggle Group | `toggle-group` |
| Long content | Scroll Area | `scroll-area` |
| Split panes | Resizable | `resizable` |
| Sliding images | Carousel | `carousel` |
| Graph | Chart | `chart` |
| Chat line | Bubble, Message | `bubble`, `message` |
| Scrolling chat | Message Scroller | `message-scroller` |
| Moving strip | Marquee | `marquee` |
| Rating | Stars | `stars` |
| Highlight | Marker | `marker` |
| File chip | Attachment | `attachment` |
| Key | Kbd | `kbd` |
| List row | Item | `item` |
| Questions | Questionnaire | `questionnaire` |

`button` and `sheet` are already in `src/components/ui`.
