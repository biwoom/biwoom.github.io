import type { APIRoute } from 'astro';
import { comparisonFiles } from '../../lib/translation';

export function getStaticPaths() {
  return Array.from(comparisonFiles(),([hash,body])=>({params:{hash},props:{body}}));
}

export const GET:APIRoute = ({props}) => new Response(props.body, {
  headers:{'Content-Type':'application/json; charset=utf-8'},
});
