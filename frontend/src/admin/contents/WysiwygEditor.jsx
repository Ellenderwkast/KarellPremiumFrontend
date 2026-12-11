import React, { useEffect, useRef } from 'react';

function WysiwygEditor({ value, onChange }) {
  const editorRef = useRef(null);

  useEffect(() => {
    if (!editorRef.current) return;
    const nextValue = value || '';
    if (editorRef.current.innerHTML !== nextValue) {
      editorRef.current.innerHTML = nextValue;
    }
  }, [value]);

  const handleInput = () => {
    if (!editorRef.current) return;
    onChange(editorRef.current.innerHTML);
  };

  const exec = (command) => {
    document.execCommand(command, false);
    editorRef.current?.focus();
    handleInput();
  };

  return (
    <div className="content-editor">
      <div className="content-editor-toolbar" aria-label="Formato del contenido">
        <button type="button" onClick={() => exec('bold')} aria-label="Negrita"><b>B</b></button>
        <button type="button" onClick={() => exec('italic')} aria-label="Cursiva"><i>I</i></button>
        <button type="button" onClick={() => exec('underline')} aria-label="Subrayado"><u>U</u></button>
        <button type="button" onClick={() => exec('insertUnorderedList')}>• Lista</button>
        <button type="button" onClick={() => exec('insertOrderedList')}>1. Lista</button>
      </div>
      <div
        ref={editorRef}
        className="content-editor-area"
        contentEditable
        suppressContentEditableWarning
        onInput={handleInput}
        role="textbox"
        aria-multiline="true"
      />
    </div>
  );
}

export default WysiwygEditor;
