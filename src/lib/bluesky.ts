export interface Reply {
  uri: string;
  url: string;
  name: string;
  date: string;
  text: string;
  replies: Reply[];
}

interface Label {
  val: string;
}

/** The parts of app.bsky.feed.defs#threadViewPost used here; blocked and deleted posts have no `post` */
export interface Thread {
  post?: {
    uri: string;
    author: { did: string; handle: string; displayName?: string; labels?: Label[] };
    record: { text?: string; createdAt: string };
    labels?: Label[];
    threadgate?: { record?: { hiddenReplies?: string[] } };
  };
  replies?: Thread[];
}

/**
 * The replies under a thread's first post, oldest first. Leaves out, along with any answers to them,
 * replies the post's author hid, replies with a moderation label, and those by people who ask
 * Bluesky not to show their posts to signed-out visitors, which is also a label.
 */
export const readReplies = (thread: Thread): Reply[] => {
  const hidden = new Set(thread.post?.threadgate?.record?.hiddenReplies);

  const read = ({ replies = [] }: Thread): Reply[] =>
    replies
      .flatMap((reply) => {
        const { post } = reply;
        if (!post || hidden.has(post.uri)) return [];
        if (post.labels?.length || post.author.labels?.length) return [];
        return {
          uri: post.uri,
          url: `https://bsky.app/profile/${post.author.did}/post/${post.uri.split("/").pop()}`,
          name: post.author.displayName?.trim() || post.author.handle,
          date: post.record.createdAt,
          text: post.record.text?.trim() ?? "",
          replies: read(reply)
        };
      })
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  return read(thread);
};

export const fetchReplies = async (uri: string): Promise<Reply[]> => {
  const query = new URLSearchParams({ uri, depth: "6", parentHeight: "0" });
  const response = await fetch(
    `https://public.api.bsky.app/xrpc/app.bsky.feed.getPostThread?${query}`
  );
  if (!response.ok) throw new Error(`Bluesky answered ${response.status}`);
  const { thread }: { thread: Thread } = await response.json();
  if (!thread.post) throw new Error("The Bluesky post is missing");
  return readReplies(thread);
};
