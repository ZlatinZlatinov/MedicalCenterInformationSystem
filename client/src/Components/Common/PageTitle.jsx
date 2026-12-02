import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/** The h1 of a page: sets the tab title and, after navigation, takes the focus to the new page. */
function PageTitle({ title, className = 'page-title', children }) {
    const ref = useRef(null);
    const { key } = useLocation();
    // 'default' is the page the user opened first: there the browser's own order is right
    const isNavigation = useRef(key !== 'default');

    useEffect(() => {
        document.title = title === 'MediCare' ? title : `${title} | MediCare`;
    }, [title]);

    useEffect(() => {
        if (isNavigation.current) {
            window.scrollTo(0, 0);
            ref.current.focus({ preventScroll: true });
        }
    }, []);

    return <h1 ref={ref} tabIndex={-1} className={className}>{children ?? title}</h1>;
}

export default PageTitle;
