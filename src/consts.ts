export const SITE_TITLE = 'Toutantic';
export const SITE_DESCRIPTION = 'Le blog de Toutantic';
export const SITE_LANG = 'fr';
export const PER_PAGE = 10; // matches WordPress posts_per_page, so /page/N/ URLs stay identical
// First URL segments that must never be used as a post slug (they are routes or reserved).
export const RESERVED_SLUGS = ['category', 'page', 'author', 'search', 'feed', 'tag', 'comments', 'rss.xml', 'sitemap-index.xml', '404', 'wp-admin', 'wp-content', 'wp-json', 'wp-login.php'];
