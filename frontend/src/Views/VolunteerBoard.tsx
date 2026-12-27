import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSessionUser } from '../features/auth/useSessionUser';
import { postActions } from '../features/volunteering/postActions';
import { postCategories, postCategoryTranslationKeys } from '../features/volunteering/postPresentation';
import { useTranslation } from '../i18n/hooks/hook';
import { messageFromError, translateMessage, type LocalizedMessage } from '../i18n/message';
import { Capability, hasCapability, isOwner } from '../modules/auth/domain/User';
import { contactVolunteer } from '../features/volunteering/contactVolunteer';
import { Dialog } from '../shared/ui/Dialog';
import { localeByLanguage } from '../i18n/locale';
import { useVolunteerPosts } from '../modules/posts/application/useVolunteerPosts';
import type { PostCategory, VolunteerPostListItem } from '../modules/posts/domain/types';
import { AsyncContent } from '../shared/ui/AsyncContent';
import { DeleteDialog } from '../shared/ui/DeleteDialog';
import Tinta from '../shared/ui/Tinta';
import '../Styles/volunteerBoard.css';

const categoryDrawings: Record<PostCategory, ReactNode> = {
  WALKING_EXERCISE: <>
    <path d="M25 25c15 2 17 12 9 15-6 2-12-5-17-2" stroke="var(--art-book)" strokeWidth="3" />
    <g transform="rotate(-32 21 18)">
      <rect x="7" y="8" width="30" height="19" rx="9" fill="var(--art-apricot)" />
      <rect x="12" y="13" width="13" height="8" rx="4" fill="var(--art-paper)" />
      <path d="M27 8V5h6v4M29 17h3" />
    </g>
    <path d="m17 38-5 3c-6 3-9-6-4-8l5-2" />
  </>,
  PET_SITTING: <>
    <path d="M7 22v18h34V22" fill="var(--art-gold)" />
    <path d="M4 20 24 5l20 15-3 4-17-12L7 24Z" fill="var(--art-ribbon)" />
    <path d="M14 39v-9l1-8 6 5h6l6-5 1 8v9" fill="var(--art-cat)" />
    <path d="M20 32v1m8-1v1m-5 3h2" />
  </>,
  VET_TRANSPORT: <>
    <path d="M4 35V19q0-5 5-5h18l7 10h6q4 0 4 5v6Z" fill="var(--art-leaf)" />
    <path d="M23 14h5l7 10H23Z" fill="var(--art-paper)" />
    <path d="M10 24h7m-3.5-3.5v7" stroke="var(--art-white)" strokeWidth="3" />
    <circle cx="13" cy="35" r="5" fill="var(--art-gold)" />
    <circle cx="35" cy="35" r="5" fill="var(--art-gold)" />
  </>,
  FOSTER_CARE: <>
    <path d="M7 21 24 7l17 14v20H7Z" fill="var(--art-paper)" />
    <path d="M3 22 24 5l21 17" stroke="var(--art-book)" strokeWidth="4" />
    <path d="M24 24c-7-8-16 1 0 11 16-10 7-19 0-11Z" fill="var(--art-ribbon)" />
  </>,
  SHELTER_SUPPORT: <>
    <path d="M7 19h34v21H7Z" fill="var(--art-apricot)" />
    <path d="m7 19 8-11h18l8 11" fill="var(--art-paper)" />
    <path d="M5 18h38v5H5Z" fill="var(--art-gold)" />
    <path d="M24 29c-6-6-12 1 0 8 12-7 6-14 0-8Z" fill="var(--art-paper)" />
  </>,
  TRAINING_BEHAVIOR: <g transform="rotate(-22 24 24)">
    <path d="M6 22 26 15h15v9H29c-1 17-22 17-23 1Z" fill="var(--art-apricot)" />
    <circle cx="17" cy="26" r="5" fill="var(--art-paper)" />
    <path d="M23 7V2m6 7 4-5M16 9l-3-4" />
  </g>,
  GROOMING_HYGIENE: <g transform="rotate(32 24 24)">
    <rect x="20" y="23" width="8" height="22" rx="4" fill="var(--art-apricot)" />
    <rect x="12" y="4" width="24" height="26" rx="10" fill="var(--art-tab)" />
    <path d="M19 11h.5m4.5 0h.5m4.5 0h.5m-10.5 6h.5m4.5 0h.5m4.5 0h.5M19 23h.5m4.5 0h.5m4.5 0h.5" />
  </g>,
  MEDICAL_SUPPORT: <>
    <path d="M16 15V8h16v7" strokeWidth="3" />
    <rect x="5" y="13" width="38" height="28" rx="6" fill="var(--art-ribbon)" />
    <path d="M21 19h6v5h5v6h-5v5h-6v-5h-5v-6h5Z" fill="var(--art-paper)" />
  </>,
  ADOPTION_REHOMING: <>
    <path d="M24 14C8-4-10 20 24 41 58 20 40-4 24 14Z" fill="var(--art-ribbon)" />
    <path d="m16 27 8-7 8 7m-14-1v6h12v-6" fill="var(--art-paper)" />
  </>,
  LOST_AND_FOUND: <>
    <path d="m28 32 10 11 5-5-11-10" fill="var(--art-apricot)" />
    <circle cx="20" cy="20" r="15" fill="var(--art-gold)" />
    <circle cx="20" cy="20" r="10" fill="var(--art-paper)" />
    <path d="M15 19q1-4 5-4" />
  </>,
  GENERAL: <g transform="rotate(-8 24 24)">
    <rect x="8" y="8" width="32" height="34" rx="3" fill="var(--art-paper)" />
    <rect x="17" y="4" width="14" height="8" rx="2" fill="var(--art-apricot)" />
    <path d="M15 20h18m-18 6h18m-18 6h10" />
  </g>,
};

function searchable(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

function authorName(post: VolunteerPostListItem) {
  return `${post.author.name} ${post.author.last_name}`.trim();
}

function CategoryDrawing({ category }: { category: PostCategory }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="var(--art-ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {categoryDrawings[category]}
    </svg>
  );
}

export default function VolunteerBoard() {
  const navigate = useNavigate();
  const { translate, currentLanguage } = useTranslation();
  const user = useSessionUser();
  const canPublish = hasCapability(user, Capability.PUBLISH_VOLUNTEER_POSTS);
  const canContact = hasCapability(user, Capability.USE_CHAT);
  const [category, setCategory] = useState<PostCategory | 'ALL'>('ALL');
  const [myOnly, setMyOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<VolunteerPostListItem | null>(null);
  const [actionError, setActionError] = useState<{ id: number; message: LocalizedMessage } | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const { items, total, page, pageSize, loading, error, goToPage, reload } = useVolunteerPosts({
    pageSize: 12,
    category: category === 'ALL' ? undefined : category,
    authorId: myOnly ? user?.id : undefined,
  });

  const detail = items.find(post => post.id === detailId);
  const ownDetail = detail?.author.id === user?.id;
  const dateFormat = new Intl.DateTimeFormat(localeByLanguage[currentLanguage], { dateStyle: 'long' });

  // Category and ownership are server filters. Text matching covers the loaded page.
  const needle = searchable(query);
  const matches = needle ? items.filter(post => searchable([
    post.title, post.content, authorName(post), translate(postCategoryTranslationKeys[post.category]),
  ].join(' ')).includes(needle)) : items;
  const count = needle ? matches.length : total;
  const pages = Math.ceil(total / pageSize);
  const ownBoard = myOnly && category === 'ALL';
  const searchLabel = translate(pages > 1 ? 'findVolunteerPostOnPage' : 'findVolunteerPost');

  async function removePost(post: VolunteerPostListItem) {
    if (pendingId !== null || post.author.id !== user?.id) return;
    setPendingId(post.id);
    setActionError(null);
    try {
      await postActions.remove(post.id);
      if (items.length === 1 && page > 1) await goToPage(page - 1);
      else await reload();
    } catch (reason) {
      setActionError({ id: post.id, message: messageFromError(reason, 'deletePostError') });
    } finally {
      setPendingId(null);
    }
  }

  async function contact(post: VolunteerPostListItem) {
    const authorId = post.author.id;
    if (!user || !canContact || pendingId !== null || authorId === user.id) return;
    setPendingId(post.id);
    setActionError(null);
    try {
      const conversationId = await contactVolunteer(user.id, post, translate('postConversationTitle', { title: post.title }));
      navigate(`/chat?postId=${post.id}&with=${authorId}&conversationId=${conversationId}`);
    } catch {
      setActionError({ id: post.id, message: { translationKey: 'chatStartError' } });
    } finally {
      setPendingId(null);
    }
  }

  return (
    <main className="volunteer-board private-overview">
      <div className="volunteer-shell">
        <header className="volunteer-header">
          <div className="volunteer-heading">
            <Tinta />
            <div>
              <p>{translate('volunteerBoardDescription')}</p>
              <h1>{translate('volunteerBoardTitle')}</h1>
            </div>
          </div>
          {canPublish ? (
            <Link to="/volunteer-home" className="ui-button"><span aria-hidden="true">+</span>{translate('publishPost')}</Link>
          ) : user && isOwner(user) && (
            <Link to="/user-profile" className="ui-button ui-button--secondary">{translate('enableVolunteering')}</Link>
          )}
        </header>

        <section className="volunteer-directory" aria-label={translate('volunteerPostsRegionLabel')}>
          <div className="volunteer-filters">
            <label className="volunteer-search">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
              </svg>
              <input type="search" value={query} aria-label={searchLabel} placeholder={searchLabel} onChange={event => setQuery(event.target.value)} />
            </label>
            <label className="volunteer-category">
              <span>{translate('category')}</span>
              <select id="category" aria-label={translate('category')} value={category} disabled={loading || pendingId !== null} onChange={event => setCategory(event.target.value as PostCategory | 'ALL')}>
                <option value="ALL">{translate('allCategories')}</option>
                {postCategories.map(item => (
                  <option value={item} key={item}>{translate(postCategoryTranslationKeys[item])}</option>
                ))}
              </select>
            </label>
            <label className="volunteer-own">
              <input type="checkbox" checked={myOnly} onChange={event => setMyOnly(event.target.checked)} disabled={!user || loading || pendingId !== null} />
              {translate('myPosts')}
            </label>
            <p className="volunteer-total" aria-live="polite">
              {!loading && !error && translate(count === 1 ? 'postCountOne' : 'postCountMany', { count })}
            </p>
          </div>

          <AsyncContent
            loading={loading}
            error={error}
            empty={!items.length}
            loadingLabel={translate('loadingPosts')}
            emptyTitle={translate(ownBoard ? 'noOwnPosts' : 'noPosts')}
            emptyDescription={translate(ownBoard && canPublish ? 'noOwnPostsDescription' : 'noPostsDescription')}
            onRetry={reload}
          >
            {!matches.length && (
              <div className="volunteer-empty" role="status">
                <p>{translate('noMatchingPosts')}</p>
                <button type="button" onClick={() => setQuery('')}>{translate('clearPostSearch')}</button>
              </div>
            )}
            {matches.map(post => {
              const author = authorName(post);
              const categoryKey = postCategoryTranslationKeys[post.category];
              return (
                <article key={post.id} className="volunteer-offer" aria-labelledby={`post-title-${post.id}`}>
                  <div className="offer-author">
                    <CategoryDrawing category={post.category} />
                    <div>
                      <p className="offer-person">{author}</p>
                      <p>{translate(categoryKey)}</p>
                    </div>
                  </div>
                  <div className="offer-copy">
                    <h2 id={`post-title-${post.id}`}>{post.title}</h2>
                    <p>{post.content.length > 240 ? post.content.slice(0, 240).trimEnd() + '…' : post.content}</p>
                  </div>
                  <button type="button" className="offer-open" aria-haspopup="dialog"
                    aria-describedby={`post-title-${post.id}`} aria-label={translate('viewVolunteerByName', { name: author })}
                    onClick={() => { setActionError(null); setDetailId(post.id); }}>
                    {translate('viewVolunteer')}
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 12h16m-6-6 6 6-6 6" />
                    </svg>
                  </button>
                  {!detail && actionError?.id === post.id && <p role="alert">{translateMessage(actionError.message, translate)}</p>}
                </article>
              );
            })}
          </AsyncContent>

          {pages > 1 && !error && (
            <nav className="volunteer-pages" aria-label={translate('paginationLabel')}>
              <button type="button" disabled={loading || page <= 1} onClick={() => goToPage(page - 1)}>← {translate('previous')}</button>
              <span>{translate('pageOf', { page, pages })}</span>
              <button type="button" disabled={loading || page >= pages} onClick={() => goToPage(page + 1)}>{translate('next')} →</button>
            </nav>
          )}
        </section>
        {detail && <Dialog isOpen title={authorName(detail)} preventClose={pendingId !== null}
          onClose={() => { setDetailId(null); setActionError(null); }}>
          <div className="offer-detail">
            <div className="offer-author">
              <CategoryDrawing category={detail.category} />
              <div>
                <p>{translate(postCategoryTranslationKeys[detail.category])}</p>
                <h3>{detail.title}</h3>
              </div>
            </div>
            <p className="offer-detail__text">{detail.content}</p>
            {detail.publishedAt && <p className="offer-detail__date">
              {translate('publishedOn', { date: dateFormat.format(new Date(detail.publishedAt)) })}
            </p>}
          </div>
          {actionError?.id === detail.id && <p className="form-alert" role="alert">{translateMessage(actionError.message, translate)}</p>}
          {ownDetail ? (
            <div className="modal-form__actions">
              <button type="button" className="ui-button ui-button--danger" onClick={() => { setDetailId(null); setDeleting(detail); }}>
                {translate('delete')}
              </button>
            </div>
          ) : canContact && (
            <div className="modal-form__actions">
              <button type="button" className="ui-button" disabled={pendingId !== null} onClick={() => contact(detail)}>
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 11a9 9 0 0 1-13 8l-5 1 1-5a9 9 0 1 1 17-4Z" />
                  <path d="M8 9h8m-8 4h5" />
                </svg>
                {pendingId === detail.id ? translate('processing') : translate('contactAction')}
              </button>
            </div>
          )}
        </Dialog>}
        {deleting && <DeleteDialog title={translate('confirmDeletePost')} description={deleting.title}
          onClose={() => setDeleting(null)} onConfirm={() => removePost(deleting)} />}
      </div>
    </main>
  );
}
