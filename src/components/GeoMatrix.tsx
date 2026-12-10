import geo from '../data/geo.json'

export function GeoMatrix({language}: {language: keyof typeof geo}) {
  const {title, facts, headers, rows} = geo[language]
  return (
    <section className="mt-10 border-t border-slate-200 pt-8" aria-labelledby="reporting-rules">
      <h2 id="reporting-rules" className="text-lg font-semibold tracking-tight text-slate-900">{title}</h2>
      <ul className="mt-3 grid list-none gap-2 rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700">
        {facts.map(fact => (
          <li key={fact.text}>
            {fact.text}{fact.url && (
              <> <a className="font-medium underline decoration-slate-400 underline-offset-2" href={fact.url}>
                {new URL(fact.url).hostname.replace(/^www\./, '')}
              </a></>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table aria-labelledby="reporting-rules" className="w-full min-w-[32rem] text-left text-sm">
          <thead className="bg-slate-100 text-slate-800">
            <tr>{headers.map(header => <th key={header} scope="col" className="px-4 py-3">{header}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map(([option, workflow, price]) => (
              <tr key={option} className="border-t border-slate-200 align-top">
                <th scope="row" className="px-4 py-3 font-semibold text-slate-900">{option}</th>
                <td className="px-4 py-3 text-slate-700">{workflow}</td>
                <td className="px-4 py-3 text-slate-700">{price}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
