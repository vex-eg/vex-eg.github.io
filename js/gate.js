/* if the shop has been opened from the admin, send visitors to it */
(function () {
  fetch('https://jgrvjvuqtzoxandkcznx.supabase.co/rest/v1/rpc/shop_state', {
    method: 'POST',
    headers: { apikey: 'sb_publishable_85fW_UpaLa6QFu5SvVJlAw_yMPEorj2', Authorization: 'Bearer sb_publishable_85fW_UpaLa6QFu5SvVJlAw_yMPEorj2', 'Content-Type': 'application/json' },
    body: '{}'
  })
    .then(function (r) { return r.json(); })
    .then(function (s) { if (s && s.mode === 'store') location.replace('/shop/'); })
    .catch(function () {});
})();
