export function energy(items, rate, days = 30, dailyCharge = 0) {
    if (!Number.isFinite(rate) || rate < 0 || !Number.isInteger(days) || days < 1 || days > 366)
        throw Error('Enter a nonnegative tariff and 1–366 days.');
    if (!Number.isFinite(dailyCharge) || dailyCharge < 0)
        throw Error('Enter a nonnegative daily charge.');
    const rows = items.map(appliance => {
        const { name, watts, hours, count } = appliance;
        if (!name || !Number.isFinite(watts) || watts < 0 || !Number.isFinite(hours) || hours < 0 || hours > 24 ||
            !Number.isSafeInteger(count) || count < 1)
            throw Error('Each appliance needs a name, nonnegative watts, 0–24 hours, and a positive integer count.');
        const kwh = (watts / 1000) * hours * count * days;
        const cost = kwh * rate;
        if (!Number.isFinite(kwh) || !Number.isFinite(cost))
            throw Error('Appliance energy or cost exceeds numeric range.');
        return { ...appliance, kwh, cost };
    });
    const kwh = rows.reduce((sum, row) => sum + row.kwh, 0);
    const usageCost = rows.reduce((sum, row) => sum + row.cost, 0);
    const fixedCost = dailyCharge * days;
    const cost = usageCost + fixedCost;
    if (!Number.isFinite(kwh) || !Number.isFinite(cost))
        throw Error('Scenario totals exceed numeric range.');
    return { rows, kwh, cost, usageCost, fixedCost };
}
export function parse(text) {
    const lines = text.split(/\r?\n/).filter(line => line.trim());
    if (!lines.length)
        throw Error('Enter at least one appliance.');
    return lines.map((line, index) => {
        const fields = line.split(',').map(value => value.trim());
        if (fields.length !== 4 || !fields[0] ||
            fields.slice(1).some(value => !/^[+\-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+\-]?\d+)?$/i.test(value)))
            throw Error('Appliance row ' + (index + 1) + ' needs name, watts, hours per day, and count.');
        return { name: fields[0], watts: Number(fields[1]), hours: Number(fields[2]), count: Number(fields[3]) };
    });
}
