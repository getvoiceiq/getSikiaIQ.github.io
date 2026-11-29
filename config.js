// SikiaIQ settings. Edit ONLY these lines, never index.html.
window.VQ_CONFIG = {
  // 1) Your n8n address. It must start with https:// and end with /webhook.
  //    TODAY this is still the temporary tunnel. At the server switch-over it becomes https://api.sikiaiq.com/webhook
   webhookBase: 'https://api.sikiaiq.com/webhook',
  sri: { 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js': 'sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT' },


  // 2) Shown to customers in Terms & Privacy and on receipts (leave '' until you have them).
  supportEmail: '',
  businessName: 'SikiaIQ',
  registeredAddress: '',
  kraPin: '',

  // 3) Set to true AFTER a Kenyan lawyer has reviewed the Terms & Privacy page.
  policiesReviewed: false
};
