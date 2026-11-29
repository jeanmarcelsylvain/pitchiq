"use client";
import { useMemo } from "react";
import { Layer, Rectangle, ResponsiveContainer, Sankey, Tooltip } from "recharts";
import { useAtlas } from "../AtlasProvider";
import { Card, Empty } from "../ui/primitives";
import { ViewHeader, SampleNote, tooltipProps } from "./common";
import { pipeline } from "@/lib/analytics";
import { TEAM_COLOR } from "@/lib/palette";

function nodeColor(name: string) {
  if (name === "USMNT") return TEAM_COLOR.USMNT;
  if (name === "USWNT") return TEAM_COLOR.USWNT;
  if (name.startsWith("Youth:")) return "#6f9ff0";
  if (["Northeast", "Midwest", "South", "West", "Outside U.S."].includes(name)) return "#16294f";
  return "#7a89a6";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Node(props: any) {
  const { x, y, width, height, payload, containerWidth } = props;
  const right = x + width + 6 > containerWidth - 140;
  return (
    <Layer>
      <Rectangle x={x} y={y} width={width} height={height} fill={nodeColor(payload.name)} radius={3} />
      <text x={right ? x - 6 : x + width + 6} y={y + height / 2} textAnchor={right ? "end" : "start"} dominantBaseline="middle" fontSize={12} fill="#0f172a">
        {payload.name.replace("Youth: ", "")} <tspan fill="#64748b">({payload.value})</tspan>
      </text>
    </Layer>
  );
}

export default function PipelineView() {
  const { filtered } = useAtlas();
  const data = useMemo(() => pipeline(filtered), [filtered]);
  return (
    <div>
      <ViewHeader kicker="Development pipeline" title="Region → first documented youth system → finishing pathway → team">
        Built only from documented stops. Players whose first youth system or finishing pathway is undocumented are <b>excluded, not imputed</b> ({data.excluded} of {filtered.length} filtered players excluded).
      </ViewHeader>
      <Card title="Pathway flow" subtitle={`${data.included} players with a complete documented pathway. Width = players.`}>
        {data.links.length === 0 ? <Empty>No players with a fully documented pathway match the filters.</Empty> : (
          <div className="h-[560px]">
            <ResponsiveContainer>
              <Sankey data={data} node={<Node />} nodePadding={18} nodeWidth={10} margin={{ top: 10, right: 150, bottom: 10, left: 10 }} link={{ stroke: "#94a3b8", strokeOpacity: 0.25 }}>
                <Tooltip {...tooltipProps} />
              </Sankey>
            </ResponsiveContainer>
          </div>
        )}
        <p className="mt-2 text-[11px] text-ink-faint">“U.S. college” takes precedence when a player both attended a pro academy and played college soccer. “Direct to pro” = no college and no academy documented, with college status known to be none.</p>
      </Card>
      <SampleNote />
    </div>
  );
}
