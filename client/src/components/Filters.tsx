import { parseDate, type CalendarDate } from "@internationalized/date";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  Box,
} from "lucide-react";
import {
  Button,
  CalendarCell,
  CalendarGrid,
  Dialog,
  DialogTrigger,
  Heading,
  ListBox,
  ListBoxItem,
  Popover,
  RangeCalendar,
  Select,
  SelectValue,
} from "react-aria-components";
import type { Catalog } from "../api.js";
import { dateLabel } from "../format.js";

export function ServicePicker({
  services,
  value,
  onChange,
}: {
  services: string[];
  value: string;
  onChange: (service: string) => void;
}) {
  return (
    <Select
      aria-label="Service"
      className="service-picker"
      selectedKey={value || "*"}
      onSelectionChange={(key) => onChange(key === "*" ? "" : String(key))}
    >
      <Button className="filter-trigger">
        <Layers size={16} />
        <SelectValue>{() => value || "All Services"}</SelectValue>
        <ChevronDown size={15} />
      </Button>
      <Popover
        className="filter-popup service-menu"
        placement="bottom start"
        offset={7}
      >
        <ListBox aria-label="Services">
          {["", ...services].map((service) => {
            const Icon = service ? Box : Layers;
            const name = service || "All Services";
            return (
              <ListBoxItem
                key={name}
                id={service || "*"}
                textValue={name}
                className="service-option"
              >
                {({ isSelected }) => (
                  <>
                    <Icon size={16} />
                    {name}
                    {isSelected && <Check className="ml-auto" size={16} />}
                  </>
                )}
              </ListBoxItem>
            );
          })}
        </ListBox>
      </Popover>
    </Select>
  );
}

export function PeriodPicker({
  catalog,
  from,
  to,
  onChange,
}: {
  catalog: Catalog;
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  const min = parseDate(catalog.from),
    max = parseDate(catalog.to);
  const start = parseDate(from),
    end = parseDate(to);
  const year = start.year !== end.year ? ", " + start.year : "";
  return (
    <DialogTrigger>
      <Button
        className="filter-trigger period-trigger"
        aria-label={"Date range, " + from + " to " + to}
      >
        <CalendarDays size={16} />
        <span>
          {dateLabel(from)}
          {year} – {dateLabel(to)}, {end.year}
        </span>
        <ChevronDown size={15} />
      </Button>
      <Popover
        placement="bottom start"
        offset={7}
        className="filter-popup period-menu"
      >
        <Dialog aria-label="Choose date range">
          {({ close }) => {
            const apply = (range: {
              start: CalendarDate;
              end: CalendarDate;
            }) => {
              onChange(range.start.toString(), range.end.toString());
              close();
            };
            return (
              <>
                <RangeCalendar
                  aria-label="Reporting period"
                  value={{ start, end }}
                  minValue={min}
                  maxValue={max}
                  onChange={apply}
                >
                  <header className="flex items-center justify-between mb-2">
                    <Button slot="previous" aria-label="Previous month">
                      <ChevronLeft size={17} />
                    </Button>
                    <Heading />
                    <Button slot="next" aria-label="Next month">
                      <ChevronRight size={17} />
                    </Button>
                  </header>
                  <CalendarGrid>
                    {(date) => <CalendarCell date={date} />}
                  </CalendarGrid>
                </RangeCalendar>
                <div className="flex justify-between gap-1 border-t border-slate-200 pt-3 mt-3">
                  {[7, 14].map((days) => {
                    const first = max.subtract({ days: days - 1 });
                    return (
                      <Button
                        key={days}
                        isDisabled={first.compare(min) < 0}
                        onPress={() => apply({ start: first, end: max })}
                      >
                        Last {days} days
                      </Button>
                    );
                  })}
                  <Button onPress={() => apply({ start: min, end: max })}>
                    Full range
                  </Button>
                </div>
                <p className="text-center text-xs mt-3">
                  Select a start and end date, or pick a preset.
                </p>
              </>
            );
          }}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
