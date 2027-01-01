import { get, post, route } from 'remix/routes'

export const routes = route({
  home: get('/'),
  reply: post('/reply'),
  assets: get('/assets/*path'),
})
