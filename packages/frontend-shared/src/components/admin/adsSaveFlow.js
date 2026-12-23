import toast from 'react-hot-toast';

export async function sendWithUploads({ campaign, prepare, upload, mediaLabel, sendingLabel, send, success, failure }) {
  const id = toast.loading(`Uploading ${mediaLabel}…`);
  try {
    const ready = await prepare(campaign, upload, (n, total) => toast.loading(`Uploading ${n} of ${total}…`, { id }));
    toast.loading(sendingLabel, { id });
    const result = await send(ready);
    if (result?.warning) toast(result.warning, { id, duration: 10000 });
    else toast.success(success(result), { id });
    return true;
  } catch (err) {
    toast.error(err.message || failure, { id, duration: 10000 });
    return false;
  }
}
