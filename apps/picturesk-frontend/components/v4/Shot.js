import Image from 'next/image';

export default function Shot({ src, alt, sizes, priority = false, className = '', ratio = '1 / 1', position = '50% 50%' }) {
  return (
    <figure className={`pk-shot ${className}`} style={{ aspectRatio: ratio }}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} style={{ objectPosition: position }} />
    </figure>
  );
}
