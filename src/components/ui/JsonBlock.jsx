import React from "react";

function prettyJson(value) {
  return JSON.stringify(value ?? {}, null, 2);
}

export default function JsonBlock({ value }) {
  return <pre className="json-block">{prettyJson(value)}</pre>;
}