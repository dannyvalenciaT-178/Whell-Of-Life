import { Fragment } from "react";

export function AreaName({ children }: { children: string }) {
  return children.split("/").map((part, index) => (
    <Fragment key={part}>
      {index > 0 && (
        <>
          /<wbr />
        </>
      )}
      {part}
    </Fragment>
  ));
}
