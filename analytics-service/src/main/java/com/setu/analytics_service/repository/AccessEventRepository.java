package com.setu.analytics_service.repository;

import com.setu.analytics_service.document.AccessEventDocument;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface AccessEventRepository extends MongoRepository<AccessEventDocument, String> {
    
}