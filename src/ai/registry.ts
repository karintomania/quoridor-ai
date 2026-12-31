import type { Agent } from './agent'
import { improviser } from './improviser'
import { minimax } from './minimax'
import { shortestPath } from './shortestPath'

/** The opponents offered on the setup screen. The first is the default. */
export const agents: readonly Agent[] = [minimax, improviser, shortestPath]
