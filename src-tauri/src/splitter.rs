use std::collections::{HashMap, HashSet};

use lopdf::{dictionary, Dictionary, Document, Object, ObjectId, Stream};

/// Inspects a PDF in memory, rejects encrypted files, and returns the page count.
pub fn inspect_pdf(bytes: &[u8]) -> Result<u32, String> {
    let doc = Document::load_mem(bytes).map_err(|e| format!("Invalid PDF file: {e}"))?;
    if doc.is_encrypted() {
        return Err("Encrypted PDFs are not supported. Please unlock the PDF first.".to_string());
    }
    let pages = doc.get_pages();
    if pages.is_empty() {
        return Err("This PDF contains no pages.".to_string());
    }
    Ok(pages.len() as u32)
}

/// Extracts and concatenates the requested 1-based `page_numbers` in exact given order
/// into a new, lossless PDF document.
pub fn extract_pages(original_bytes: &[u8], page_numbers: &[u32]) -> Result<Vec<u8>, String> {
    if page_numbers.is_empty() {
        return Err("Please select at least one page.".to_string());
    }

    let src_doc =
        Document::load_mem(original_bytes).map_err(|e| format!("Invalid PDF file: {e}"))?;
    if src_doc.is_encrypted() {
        return Err("Encrypted PDFs are not supported. Please unlock the PDF first.".to_string());
    }

    let pages_map = src_doc.get_pages();
    let total_pages = pages_map.len() as u32;
    if total_pages == 0 {
        return Err("This PDF contains no pages.".to_string());
    }

    for &page_num in page_numbers {
        if page_num == 0 || !pages_map.contains_key(&page_num) {
            return Err(format!(
                "Page {page_num} is out of range (document has {total_pages} pages)."
            ));
        }
    }

    // Track all /Page and /Pages objects so stray link annotations or references
    // never pull unselected pages into the extracted output PDF.
    let mut page_tree_ids = HashSet::new();
    for (&obj_id, obj) in &src_doc.objects {
        if let Ok(dict) = obj.as_dict() {
            if let Ok(obj_type) = dict.get(b"Type").and_then(Object::as_name) {
                if obj_type == b"Page" || obj_type == b"Pages" {
                    page_tree_ids.insert(obj_id);
                }
            }
        }
    }

    let mut out_doc = Document::with_version(src_doc.version.clone());
    let pages_root_id = out_doc.new_object_id();
    let mut remap: HashMap<ObjectId, ObjectId> = HashMap::new();
    let mut kids: Vec<Object> = Vec::with_capacity(page_numbers.len());

    for &page_num in page_numbers {
        let src_page_id = pages_map[&page_num];
        let mut materialized = materialize_page_dict(&src_doc, src_page_id)?;

        // Detach source tree links & structure references that belong to the full document
        materialized.remove(b"Parent");
        materialized.remove(b"B");
        materialized.remove(b"StructParents");

        let new_page_id = out_doc.new_object_id();
        let mut new_page_dict = Dictionary::new();

        for (key, value) in materialized.iter() {
            let rewritten = rewrite_object(
                &src_doc,
                &mut out_doc,
                value,
                &mut remap,
                &page_tree_ids,
                src_page_id,
                new_page_id,
            )?;
            new_page_dict.set(key.clone(), rewritten);
        }

        new_page_dict.set("Type", Object::Name(b"Page".to_vec()));
        new_page_dict.set("Parent", Object::Reference(pages_root_id));

        out_doc
            .objects
            .insert(new_page_id, Object::Dictionary(new_page_dict));
        kids.push(Object::Reference(new_page_id));
    }

    let pages_dict = dictionary! {
        "Type" => "Pages",
        "Kids" => kids,
        "Count" => page_numbers.len() as i64,
    };
    out_doc
        .objects
        .insert(pages_root_id, Object::Dictionary(pages_dict));

    let catalog_id = out_doc.add_object(dictionary! {
        "Type" => "Catalog",
        "Pages" => pages_root_id,
    });
    out_doc
        .trailer
        .set("Root", Object::Reference(catalog_id));

    // Preserve safe document Info metadata if present
    if let Ok(info_obj) = src_doc.trailer.get(b"Info") {
        if let Ok(info_ref) = info_obj.as_reference() {
            if let Ok(info_dict) = src_doc.get_dictionary(info_ref) {
                let mut new_info = Dictionary::new();
                for (k, v) in info_dict.iter() {
                    if let Ok(rewritten) = rewrite_object(
                        &src_doc,
                        &mut out_doc,
                        v,
                        &mut remap,
                        &page_tree_ids,
                        (0, 0),
                        (0, 0),
                    ) {
                        new_info.set(k.clone(), rewritten);
                    }
                }
                new_info.set(
                    "Producer",
                    Object::string_literal("SplitPDF (Philippe BAQUE)"),
                );
                let new_info_id = out_doc.add_object(new_info);
                out_doc
                    .trailer
                    .set("Info", Object::Reference(new_info_id));
            }
        }
    }

    out_doc.renumber_objects();

    let mut out_bytes = Vec::new();
    out_doc
        .save_to(&mut out_bytes)
        .map_err(|e| format!("Failed to serialize output PDF: {e}"))?;

    Ok(out_bytes)
}

/// Copies a `/Page` dictionary and resolves inheritable PDF page attributes
/// (`/Resources`, `/MediaBox`, `/CropBox`, `/Rotate`) from ancestor `/Pages` nodes.
fn materialize_page_dict(doc: &Document, page_id: ObjectId) -> Result<Dictionary, String> {
    let mut dict = doc
        .get_dictionary(page_id)
        .map_err(|e| format!("Failed to read PDF page object: {e}"))?
        .clone();

    const INHERITABLE_KEYS: [&[u8]; 4] = [b"Resources", b"MediaBox", b"CropBox", b"Rotate"];

    let mut visited = HashSet::new();
    visited.insert(page_id);
    let mut current_parent = dict.get(b"Parent").ok().and_then(|o| o.as_reference().ok());

    while let Some(parent_id) = current_parent {
        if !visited.insert(parent_id) {
            break;
        }
        let Ok(parent_dict) = doc.get_dictionary(parent_id) else {
            break;
        };
        for key in INHERITABLE_KEYS {
            if !dict.has(key) {
                if let Ok(val) = parent_dict.get(key) {
                    dict.set(key.to_vec(), val.clone());
                }
            }
        }
        current_parent = parent_dict
            .get(b"Parent")
            .ok()
            .and_then(|o| o.as_reference().ok());
    }

    Ok(dict)
}

fn rewrite_object(
    src_doc: &Document,
    out_doc: &mut Document,
    obj: &Object,
    remap: &mut HashMap<ObjectId, ObjectId>,
    page_tree_ids: &HashSet<ObjectId>,
    current_src_page_id: ObjectId,
    current_new_page_id: ObjectId,
) -> Result<Object, String> {
    match obj {
        Object::Reference(src_id) => {
            if *src_id == current_src_page_id && current_new_page_id != (0, 0) {
                return Ok(Object::Reference(current_new_page_id));
            }
            if page_tree_ids.contains(src_id) {
                return Ok(Object::Null);
            }
            if let Some(&mapped_id) = remap.get(src_id) {
                return Ok(Object::Reference(mapped_id));
            }

            let Some(src_target) = src_doc.objects.get(src_id) else {
                return Ok(Object::Null);
            };

            let new_id = out_doc.new_object_id();
            remap.insert(*src_id, new_id);

            let rewritten = rewrite_object(
                src_doc,
                out_doc,
                src_target,
                remap,
                page_tree_ids,
                current_src_page_id,
                current_new_page_id,
            )?;
            out_doc.objects.insert(new_id, rewritten);
            Ok(Object::Reference(new_id))
        }
        Object::Array(items) => {
            let mut new_items = Vec::with_capacity(items.len());
            for item in items {
                new_items.push(rewrite_object(
                    src_doc,
                    out_doc,
                    item,
                    remap,
                    page_tree_ids,
                    current_src_page_id,
                    current_new_page_id,
                )?);
            }
            Ok(Object::Array(new_items))
        }
        Object::Dictionary(dict) => {
            let mut new_dict = Dictionary::new();
            for (k, v) in dict.iter() {
                let rewritten = rewrite_object(
                    src_doc,
                    out_doc,
                    v,
                    remap,
                    page_tree_ids,
                    current_src_page_id,
                    current_new_page_id,
                )?;
                new_dict.set(k.clone(), rewritten);
            }
            Ok(Object::Dictionary(new_dict))
        }
        Object::Stream(stream) => {
            let mut new_dict = Dictionary::new();
            for (k, v) in stream.dict.iter() {
                if k == b"Length" {
                    continue;
                }
                let rewritten = rewrite_object(
                    src_doc,
                    out_doc,
                    v,
                    remap,
                    page_tree_ids,
                    current_src_page_id,
                    current_new_page_id,
                )?;
                new_dict.set(k.clone(), rewritten);
            }
            new_dict.set("Length", Object::Integer(stream.content.len() as i64));
            Ok(Object::Stream(Stream::new(new_dict, stream.content.clone())))
        }
        other => Ok(other.clone()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use lopdf::content::{Content, Operation};

    fn build_sample_pdf(num_pages: u32) -> Vec<u8> {
        let mut doc = Document::with_version("1.5");
        let pages_id = doc.new_object_id();

        let font_id = doc.add_object(dictionary! {
            "Type" => "Font",
            "Subtype" => "Type1",
            "BaseFont" => "Helvetica",
        });

        let resources_id = doc.add_object(dictionary! {
            "Font" => dictionary! {
                "F1" => font_id,
            },
        });

        let mut kids = Vec::new();
        let mut page_ids = Vec::new();

        for i in 1..=num_pages {
            let content = Content {
                operations: vec![
                    Operation::new("BT", vec![]),
                    Operation::new("Tf", vec!["F1".into(), 18.into()]),
                    Operation::new("Td", vec![50.into(), 700.into()]),
                    Operation::new("Tj", vec![Object::string_literal(format!("Page {i}"))]),
                    Operation::new("ET", vec![]),
                ],
            };
            let content_id = doc.add_object(Stream::new(dictionary! {}, content.encode().unwrap()));
            let page_id = doc.add_object(dictionary! {
                "Type" => "Page",
                "Parent" => pages_id,
                "Contents" => content_id,
            });
            page_ids.push(page_id);
            kids.push(Object::Reference(page_id));
        }

        // Add an internal link annotation on page 3 pointing to page 6 to ensure
        // unselected page 6 is not pulled into output when only page 3 is extracted.
        if num_pages >= 6 {
            let annot_id = doc.add_object(dictionary! {
                "Type" => "Annot",
                "Subtype" => "Link",
                "Rect" => vec![0.into(), 0.into(), 100.into(), 20.into()],
                "Dest" => vec![Object::Reference(page_ids[5]), "Fit".into()],
            });
            if let Ok(page3) = doc.get_object_mut(page_ids[2]).and_then(Object::as_dict_mut) {
                page3.set("Annots", vec![Object::Reference(annot_id)]);
            }
        }

        // Put MediaBox and Resources on parent /Pages node to test inheritance!
        let pages_dict = dictionary! {
            "Type" => "Pages",
            "Kids" => kids,
            "Count" => num_pages as i64,
            "MediaBox" => vec![0.into(), 0.into(), 595.into(), 842.into()],
            "Resources" => resources_id,
        };
        doc.objects.insert(pages_id, Object::Dictionary(pages_dict));

        let catalog_id = doc.add_object(dictionary! {
            "Type" => "Catalog",
            "Pages" => pages_id,
        });
        doc.trailer.set("Root", catalog_id);

        let mut bytes = Vec::new();
        doc.save_to(&mut bytes).unwrap();
        bytes
    }

    fn extract_page_text(doc: &Document, page_id: ObjectId) -> String {
        let raw = doc.get_page_content(page_id).unwrap();
        let content = Content::decode(&raw).unwrap();
        let mut text = String::new();
        for op in content.operations {
            if op.operator == "Tj" {
                for operand in op.operands {
                    if let Ok(bytes) = operand.as_str() {
                        text.push_str(&String::from_utf8_lossy(bytes));
                    }
                }
            }
        }
        text
    }

    #[test]
    fn extract_single_page() {
        let pdf = build_sample_pdf(8);
        assert_eq!(inspect_pdf(&pdf).unwrap(), 8);

        let out = extract_pages(&pdf, &[4]).unwrap();
        let out_doc = Document::load_mem(&out).unwrap();
        let pages = out_doc.get_pages();
        assert_eq!(pages.len(), 1);
        assert_eq!(extract_page_text(&out_doc, pages[&1]), "Page 4");

        let page_dict = out_doc.get_dictionary(pages[&1]).unwrap();
        assert!(page_dict.has(b"MediaBox"));
        assert!(page_dict.has(b"Resources"));
    }

    #[test]
    fn extract_multiple_pages_preserving_order() {
        let pdf = build_sample_pdf(8);

        let out = extract_pages(&pdf, &[3, 5, 7]).unwrap();
        let out_doc = Document::load_mem(&out).unwrap();
        let pages = out_doc.get_pages();
        assert_eq!(pages.len(), 3);
        assert_eq!(extract_page_text(&out_doc, pages[&1]), "Page 3");
        assert_eq!(extract_page_text(&out_doc, pages[&2]), "Page 5");
        assert_eq!(extract_page_text(&out_doc, pages[&3]), "Page 7");
    }

    #[test]
    fn extract_pages_in_custom_order() {
        let pdf = build_sample_pdf(8);

        let out = extract_pages(&pdf, &[7, 2, 5]).unwrap();
        let out_doc = Document::load_mem(&out).unwrap();
        let pages = out_doc.get_pages();
        assert_eq!(pages.len(), 3);
        assert_eq!(extract_page_text(&out_doc, pages[&1]), "Page 7");
        assert_eq!(extract_page_text(&out_doc, pages[&2]), "Page 2");
        assert_eq!(extract_page_text(&out_doc, pages[&3]), "Page 5");
    }

    #[test]
    fn rejects_empty_or_out_of_range() {
        let pdf = build_sample_pdf(4);
        assert!(extract_pages(&pdf, &[]).is_err());
        assert!(extract_pages(&pdf, &[0]).is_err());
        assert!(extract_pages(&pdf, &[5]).is_err());
    }
}
