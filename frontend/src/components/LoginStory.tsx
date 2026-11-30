// A looping, decorative replay of the review flow shown on the sign-in page.
// Everything is static markup animated by CSS keyframes on one shared
// timeline (see login.css). With reduced motion the keyframes are removed and
// the base styles show a finished, readable frame.
export function LoginStory() {
  return (
    <div className="story" aria-hidden="true">
      <div className="story-window">
        <div className="story-bar">
          <span className="story-dots"><i /><i /><i /></span>
          <span className="story-ref">T-1042</span>
          <span className="story-title">Cannot sign in to the sample product</span>
        </div>
        <div className="story-body">
          <div className="story-ticket">
            <span className="story-avatar">RA</span>
            <div>
              <p className="story-who">requester-a <span>· High · Open</span></p>
              <p>Since this morning the sign-in page says my account is unavailable.</p>
            </div>
          </div>

          <div className="story-run">
            <p className="story-state">
              <i />
              <span className="s-working">Analysing with read-only tools</span>
              <span className="s-review">Ready for your review</span>
              <span className="s-sent">Reply sent to requester</span>
            </p>
            <ol className="story-tools">
              <li className="t1"><b>Ticket history</b> 2 results</li>
              <li className="t2"><b>Knowledge search</b> “Sample access resolution” · 1 result</li>
            </ol>
            <blockquote className="story-quote">
              <mark>Confirm the requester is using the expected synthetic account</mark>, then ask them to
              repeat the documented sign-in steps.
              <small>Source d5d10759 · passage ac1ff504</small>
            </blockquote>
            <div className="story-draft">
              <span className="l1">Thanks for the details. Please check that you are using</span>
              <span className="l2">the synthetic account, then repeat the sign-in steps.</span>
            </div>
            <div className="story-actions">
              <span className="story-approve">
                <span className="a-idle">Approve and send</span>
                <span className="a-done">Sent</span>
              </span>
              <span className="story-ghost">Edit reply</span>
            </div>
          </div>
        </div>
      </div>
      <ol className="story-steps">
        <li className="c1">Ticket arrives</li>
        <li className="c2">Tools gather context</li>
        <li className="c3">Draft cites a source</li>
        <li className="c4">A person approves</li>
      </ol>
    </div>
  );
}
