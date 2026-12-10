export const sampleCsv = `Name,Shipping Country,Financial Status,Fulfillment Status,Canceled at,Lineitem quantity,Lineitem SKU,Lineitem name,Lineitem requires shipping,Fulfilled at
#1001,DE,paid,fulfilled,,1,SLEEVE,Paper sleeve,true,2026-02-10 10:00:00 +0100
#1001,,,,,1,SLEEVE,Paper sleeve,true,
,,,,,1,BAG,Plastic bag,true,
#1002,DE,paid,fulfilled,,1,BAG,Plastic bag,true,2026-02-12 10:00:00 +0100
#1003,FR,paid,fulfilled,,1,BAG,Plastic bag,true,2026-02-12 10:00:00 +0100
#1004,DE,paid,fulfilled,2026-02-14,1,BAG,Plastic bag,true,2026-02-12 10:00:00 +0100
#1005,DE,refunded,fulfilled,,1,BAG,Plastic bag,true,2026-02-12 10:00:00 +0100
#1006,DE,paid,unfulfilled,,1,BAG,Plastic bag,true,
`

export const samplePrimary = {
  'sku:SLEEVE': {confirmed: true, grams: {paper: '10'}},
  'sku:BAG': {confirmed: true, grams: {plastic: '5'}},
}
export const sampleBands = [
  {confirmed: true, grams: {paper: '25'}},
  {confirmed: true, grams: {paper: '75'}},
  {confirmed: true, grams: {paper: '150'}},
] as const
