/* eslint-disable jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role -- see below */

/**
 * A table that becomes cards on a phone. CSS takes the table meaning away when it changes
 * `display`, so the roles are written out; cells repeat their heading in `data-label`.
 */
function DataTable({ caption, headings, children }) {
    return (
        <table className="data-table" role="table">
            <caption className="visually-hidden">{caption}</caption>
            <thead role="rowgroup">
                <tr role="row">
                    {headings.map((heading) => <th key={heading} scope="col" role="columnheader">{heading}</th>)}
                </tr>
            </thead>
            <tbody role="rowgroup">{children}</tbody>
        </table>
    );
}

export function DataCell({ label, children }) {
    return <td role="cell" data-label={label}><div>{children}</div></td>;
}

export default DataTable;
