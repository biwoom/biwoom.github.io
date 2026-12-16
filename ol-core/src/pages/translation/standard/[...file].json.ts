import { publicEditionFiles } from '../../../lib/translation';
import type { APIRoute } from 'astro';

export const getStaticPaths = publicEditionFiles;
export const GET: APIRoute = ({props}) => new Response(props.body, {
  headers: {'Content-Type': 'application/json; charset=utf-8'}
});
