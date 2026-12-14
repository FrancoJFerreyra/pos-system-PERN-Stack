import { DatePicker } from "@ark-ui/react";
import type { ReactNode } from "react";
import { datePicker } from "./DatePicker.variants";

type Props = {
  previousIcon: ReactNode;
  nextIcon: ReactNode;
};

const COLUMNS = 4;

/** Days, months and years: the title of each view zooms out to the next one. */
const CalendarViews = ({ previousIcon, nextIcon }: Props) => {
  const styles = datePicker();

  const header = (
    <DatePicker.ViewControl className={styles.header()}>
      <DatePicker.PrevTrigger className={styles.iconButton()} type="button">
        {previousIcon}
      </DatePicker.PrevTrigger>
      <DatePicker.ViewTrigger className={styles.viewTrigger()} type="button">
        <DatePicker.RangeText />
      </DatePicker.ViewTrigger>
      <DatePicker.NextTrigger className={styles.iconButton()} type="button">
        {nextIcon}
      </DatePicker.NextTrigger>
    </DatePicker.ViewControl>
  );

  return (
    <DatePicker.Context>
      {(api) => (
        <>
          <DatePicker.View view="day">
            {header}
            <DatePicker.Table className={styles.table()}>
              <DatePicker.TableHead>
                <DatePicker.TableRow>
                  {api.weekDays.map((weekDay) => (
                    <DatePicker.TableHeader
                      key={weekDay.long}
                      className={styles.weekDay()}
                    >
                      {weekDay.narrow}
                    </DatePicker.TableHeader>
                  ))}
                </DatePicker.TableRow>
              </DatePicker.TableHead>
              <DatePicker.TableBody>
                {api.weeks.map((week) => (
                  <DatePicker.TableRow key={week[0].toString()}>
                    {week.map((date) => (
                      <DatePicker.TableCell key={date.toString()} value={date}>
                        <DatePicker.TableCellTrigger className={styles.cell()}>
                          {date.day}
                        </DatePicker.TableCellTrigger>
                      </DatePicker.TableCell>
                    ))}
                  </DatePicker.TableRow>
                ))}
              </DatePicker.TableBody>
            </DatePicker.Table>
          </DatePicker.View>
          {(["month", "year"] as const).map((view) => {
            const rows =
              view === "month"
                ? api.getMonthsGrid({ columns: COLUMNS, format: "short" })
                : api.getYearsGrid({ columns: COLUMNS });
            return (
              <DatePicker.View key={view} view={view}>
                {header}
                <DatePicker.Table className={styles.table()}>
                  <DatePicker.TableBody>
                    {rows.map((row) => (
                      <DatePicker.TableRow key={row[0].value}>
                        {row.map((cell) => (
                          <DatePicker.TableCell
                            key={cell.value}
                            value={cell.value}
                          >
                            <DatePicker.TableCellTrigger
                              className={styles.cell()}
                            >
                              {cell.label}
                            </DatePicker.TableCellTrigger>
                          </DatePicker.TableCell>
                        ))}
                      </DatePicker.TableRow>
                    ))}
                  </DatePicker.TableBody>
                </DatePicker.Table>
              </DatePicker.View>
            );
          })}
        </>
      )}
    </DatePicker.Context>
  );
};

export default CalendarViews;
