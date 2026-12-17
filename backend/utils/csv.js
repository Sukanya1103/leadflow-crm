const escapeCsvValue = (value) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const stringifyCsv = (headers, rows) =>
  [headers, ...rows].map((row) => row.map(escapeCsvValue).join(",")).join("\r\n") + "\r\n";

const parseCsv = (input) => {
  const text = input.replace(/^\uFEFF/, "");
  const records = [];
  let record = [];
  let field = "";
  let inQuotes = false;
  let afterQuote = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
          afterQuote = true;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (afterQuote) {
      if (char === ",") {
        record.push(field);
        field = "";
        afterQuote = false;
      } else if (char === "\r" || char === "\n") {
        record.push(field);
        records.push(record);
        record = [];
        field = "";
        afterQuote = false;
        if (char === "\r" && text[index + 1] === "\n") index += 1;
      } else if (char !== " " && char !== "\t") {
        throw new Error("Unexpected character after a quoted CSV field");
      }
      continue;
    }

    if (char === '"') {
      if (field.length > 0) throw new Error("Unexpected quote in an unquoted CSV field");
      inQuotes = true;
    } else if (char === ",") {
      record.push(field);
      field = "";
    } else if (char === "\r" || char === "\n") {
      record.push(field);
      records.push(record);
      record = [];
      field = "";
      if (char === "\r" && text[index + 1] === "\n") index += 1;
    } else {
      field += char;
    }
  }

  if (inQuotes) throw new Error("CSV contains an unterminated quoted field");
  if (record.length > 0 || field.length > 0 || afterQuote) {
    record.push(field);
    records.push(record);
  }

  return records;
};

module.exports = { parseCsv, stringifyCsv };
