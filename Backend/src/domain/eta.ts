import { haversineKm, nodeToPoint } from '../lib/geo';
import { RouteNode } from './types';

/** Off-blocks to wheels-up. */
export const TAXI_OUT_MINUTES = 10;

/**
 * Estimated time over each route node. The departure node gets the off-blocks
 * time; enroute nodes are spread over the airborne portion in proportion to
 * distance flown, so the arrival node lands exactly on the block time.
 */
export function computeNodeEtas(nodes: RouteNode[], blockMinutes: number, offBlocks: Date): Date[] {
  const cumulative = nodes.reduce<number[]>((acc, node, index) => {
    acc.push(index === 0 ? 0 : acc[index - 1] + haversineKm(nodeToPoint(nodes[index - 1]), nodeToPoint(node)));
    return acc;
  }, []);
  const total = cumulative[cumulative.length - 1] || 1;
  const airborne = Math.max(blockMinutes - TAXI_OUT_MINUTES, 1);

  return nodes.map((_, index) => {
    if (index === 0) return offBlocks;
    const minutes = TAXI_OUT_MINUTES + (cumulative[index] / total) * airborne;
    return new Date(offBlocks.getTime() + minutes * 60_000);
  });
}
