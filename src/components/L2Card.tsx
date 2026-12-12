import { Button, Card, CardActions, CardContent, CardHeader } from "@mui/material";
import type { PropsWithChildren } from "react";
import type { z } from "zod";
import type { schemas } from "../odinApi/cloud_client";
import { stringifyPilotJson } from "../odinApi/pilot";
import { isTemperatureProduct } from "./plots/profileGeometry";
import { saveJson } from "./plots/scientificValues";

type L2 = z.infer<typeof schemas.Product>;

export function L2Card({ data, children }: PropsWithChildren<{ data: L2 }>) {
  const temperature = isTemperatureProduct(data.name);
  return <Card variant="outlined" component="article" sx={{ minWidth: 0 }}>
    <CardHeader title={temperature ? "Atmospheric temperature" : data.name}
      subheader={temperature ? `${data.name} · Scan ${data.scanid}` : `Scan ${data.scanid}`}
      slotProps={{ subheader: { sx: { overflowWrap: "anywhere" } }, title: { component: "h3", variant: "h6", sx: { overflowWrap: "anywhere" } } }} />
    <CardContent>{children}</CardContent>
    <CardActions disableSpacing sx={{ px: 2, pb: 2, flexWrap: "wrap", gap: 1 }}>
      <Button variant="outlined" onClick={() => saveJson(data.data, `${data.scanid}_${data.name}.json`, stringifyPilotJson)}>Download data JSON</Button>
      <Button onClick={() => saveJson(data, `${data.scanid}_${data.name}_product.json`, stringifyPilotJson)}>Download product JSON</Button>
    </CardActions>
  </Card>;
}
