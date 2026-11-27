const CARD_CLASS =
  'm-0 py-7 px-4 md:p-6 rounded-2xl shadow-[0px_0px_10px_0px_rgba(0,0,0,0.1)] bg-white flex flex-col gap-4';

function Field() {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="h-3 w-20 rounded bg-gray-100" />
      <div className="h-10.5 rounded-xl bg-gray-100" />
    </div>
  );
}

export default function FormSkeleton({
  pills = 0,
  fieldRows = [],
  counterRows = 0,
}) {
  return (
    <div className={CARD_CLASS} role="status" aria-label="Loading form">
      <div className="animate-pulse flex flex-col gap-4">
        {pills > 0 && (
          <div className="flex gap-2">
            {Array.from({ length: pills }).map((_, i) => (
              <div key={i} className="flex-1 h-9 rounded-xl bg-gray-100" />
            ))}
          </div>
        )}

        {fieldRows.map((columns, row) => (
          <div
            key={row}
            className={`grid gap-3 ${
              columns > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {Array.from({ length: columns }).map((_, i) => (
              <Field key={i} />
            ))}
          </div>
        ))}

        {counterRows > 0 && (
          <div className="flex flex-col gap-1.5">
            <div className="h-3 w-24 rounded bg-gray-100" />
            <div className="border border-gray-200 rounded-xl px-4 py-3 flex flex-col gap-3">
              {Array.from({ length: counterRows }).map((_, i) => (
                <div key={i} className="flex flex-col gap-3">
                  {i > 0 && <div className="border-t border-gray-100" />}
                  <div className="flex items-center justify-between gap-3">
                    <div className="h-4 w-28 rounded bg-gray-100" />
                    <div className="flex items-center gap-2 lg:gap-3">
                      <div className="w-9 h-9 lg:w-7 lg:h-7 rounded-full bg-gray-100" />
                      <div className="w-6 h-4 rounded bg-gray-100" />
                      <div className="w-9 h-9 lg:w-7 lg:h-7 rounded-full bg-gray-100" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="h-3 w-full rounded bg-gray-100" />
        <div className="h-12 rounded-xl bg-gray-200" />
      </div>
      <span className="sr-only">Loading form</span>
    </div>
  );
}
